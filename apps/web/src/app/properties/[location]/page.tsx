import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SearchResults } from '@/components/property/search-results';
import { getInventoryByLocation, getLocations } from '@/server/public-data';

type Props = { params: Promise<{ location: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Location landing pages are indexable only with enough genuine inventory (avoids thin SEO pages). */
const MIN_LISTINGS_FOR_INDEX = 3;

async function resolve(slug: string) {
  const loc = (await getLocations()).find((l) => l.slug === slug && (l.level === 'NEIGHBOURHOOD' || l.level === 'ESTATE' || l.level === 'COUNTY'));
  if (!loc) return null;
  const count = (await getInventoryByLocation())[loc.id] ?? 0;
  return { loc, count };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await resolve((await params).location);
  if (!r) return {};
  return {
    title: `Homes to rent and buy in ${r.loc.name}, Nairobi`,
    description: `Browse ${r.count > 0 ? r.count : ''} reviewed homes in ${r.loc.name}. Filter by rent or sale, budget, bedrooms and amenities.`.replace('  ', ' '),
    alternates: { canonical: `/properties/${r.loc.slug}` },
    robots: r.count >= MIN_LISTINGS_FOR_INDEX ? undefined : { index: false, follow: true },
  };
}

export default async function LocationPage({ params, searchParams }: Props) {
  const r = await resolve((await params).location);
  if (!r) notFound();
  return <SearchResults searchParams={await searchParams} fixed={{ location: r.loc.slug }} heading={`Homes in ${r.loc.name}`} intro={r.loc.aliases.length ? `Including ${r.loc.aliases.join(', ')}.` : undefined} />;
}
