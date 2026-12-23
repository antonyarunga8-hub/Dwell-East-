import type { Metadata } from 'next';
import { SearchResults } from '@/components/property/search-results';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  // Filtered combinations are not indexed (avoids thin/duplicate pages); the canonical is the unfiltered listing page.
  const filtered = Object.keys(sp).some((k) => k !== 'page');
  return {
    title: 'Homes to rent and buy in Nairobi',
    description: 'Search reviewed homes to rent and buy across Nairobi by neighbourhood, budget, bedrooms and amenities.',
    alternates: { canonical: '/properties' },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function PropertiesPage({ searchParams }: Props) {
  return <SearchResults searchParams={await searchParams} heading="Homes in Nairobi" />;
}
