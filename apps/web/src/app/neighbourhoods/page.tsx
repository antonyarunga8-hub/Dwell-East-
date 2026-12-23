import type { Metadata } from 'next';
import Link from 'next/link';
import { FEATURED_SEARCH_NEIGHBOURHOODS } from '@dwell-east/domain';
import { getCmsList, getInventoryByLocation, getLocations } from '@/server/public-data';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'Nairobi neighbourhoods', description: 'Explore Nairobi neighbourhoods and the homes available in each.', alternates: { canonical: '/neighbourhoods' } };

export default async function NeighbourhoodsPage() {
  const [locs, inv, guides] = await Promise.all([getLocations(), getInventoryByLocation(), getCmsList('NEIGHBOURHOOD_GUIDE')]);
  const hoods = locs.filter((l) => l.level === 'NEIGHBOURHOOD').sort((a, b) => (FEATURED_SEARCH_NEIGHBOURHOODS as readonly string[]).indexOf(a.name) - (FEATURED_SEARCH_NEIGHBOURHOODS as readonly string[]).indexOf(b.name));
  return (
    <div className="container-page pt-12">
      <p className="eyebrow">Neighbourhoods</p>
      <h1 className="mt-2 text-4xl font-extrabold md:text-5xl">Where would you like to live?</h1>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {hoods.map((l) => {
          const guide = guides.find((g) => g.document.slug === l.slug);
          const n = inv[l.id] ?? 0;
          return (
            <div key={l.id} className="card p-6">
              <h2 className="text-2xl font-bold">{l.name}</h2>
              <p className="mt-1 text-sm text-muted">{n > 0 ? `${n} available ${n === 1 ? 'home' : 'homes'}` : 'No homes listed yet'}</p>
              <div className="mt-5 flex gap-2">
                <Link href={`/properties/${l.slug}`} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-on-primary">Browse homes</Link>
                {guide && <Link href={`/neighbourhoods/${l.slug}`} className="rounded-full border border-line px-4 py-2 text-sm font-semibold hover:border-secondary">Read guide</Link>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
