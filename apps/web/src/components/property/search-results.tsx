import Link from 'next/link';
import { Suspense } from 'react';
import { propertySearchSchema } from '@dwell-east/validation';
import type { Location } from '@dwell-east/domain';
import { getLocations, searchPublic } from '@/server/public-data';
import { PropertyGrid } from './property-card';
import { Filters } from './filters';
import { SearchBar } from './search-bar';
import { SaveSearch } from './save-search';
import { EmptyStateStatic } from '@/components/ui/static';

type SP = Record<string, string | string[] | undefined>;

export function flattenSearchParams(sp: SP): Record<string, string> {
  return Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] ?? '' : v ?? '']).filter(([, v]) => v !== ''));
}

/** Shared search results page body used by /properties, /properties/for-rent, /for-sale and /properties/[location]. */
export async function SearchResults({ searchParams, fixed, heading, intro }: { searchParams: SP; fixed?: { listingType?: 'RENT' | 'SALE'; location?: string }; heading: string; intro?: string }) {
  const raw = { ...flattenSearchParams(searchParams), ...(fixed?.listingType ? { listingType: fixed.listingType } : {}), ...(fixed?.location ? { location: fixed.location } : {}) };
  const parsed = propertySearchSchema.safeParse(raw);
  const input = parsed.success ? parsed.data : propertySearchSchema.parse({});
  const [result, locations] = await Promise.all([searchPublic(input), getLocations()]);
  const { page: _page, pageSize: _size, sort: _sort, ...filters } = raw as Record<string, string>;
  const place = result.resolvedLocation?.name ?? filters.q;
  const suggestedName = [filters.bedrooms && `${filters.bedrooms}+ bed`, filters.listingType === 'SALE' ? 'homes for sale' : filters.listingType === 'RENT' ? 'homes to rent' : 'homes', place && `in ${place}`].filter(Boolean).join(' ').slice(0, 80);

  return (
    <div className="container-page pt-10">
      <h1 className="text-3xl font-extrabold md:text-5xl">{heading}</h1>
      {intro && <p className="mt-3 max-w-2xl text-lg text-muted">{intro}</p>}
      <div className="mt-6 max-w-3xl"><SearchBar initialQuery={input.q ?? ''} initialType={input.listingType ?? fixed?.listingType ?? 'RENT'} /></div>
      <div className="mt-6">
        <Suspense>
          <Filters locations={locations as Location[]} total={result.total} fixedListingType={fixed?.listingType} />
        </Suspense>
      </div>
      {parsed.success && Object.keys(filters).length > 0 && <div className="mt-4"><Suspense><SaveSearch query={filters} suggestedName={suggestedName} /></Suspense></div>}
      {!parsed.success && <p role="alert" className="mt-4 text-sm text-danger">Some filters were invalid and have been ignored.</p>}
      <div className="mt-10">
        {result.items.length > 0 ? (
          <PropertyGrid items={result.items} />
        ) : (
          <EmptyStateStatic
            title="No homes match yet"
            body="We only show listings that have been reviewed and are available right now. Try widening your budget or area, or save this search and we will tell you when a match is listed."
            action={<Link href={fixed?.listingType === 'SALE' ? '/properties/for-sale' : fixed?.listingType === 'RENT' ? '/properties/for-rent' : '/properties'} className="rounded-full bg-primary px-5 py-2.5 font-semibold text-on-primary">Clear filters</Link>}
          />
        )}
      </div>
      {result.totalPages > 1 && <Pagination page={result.page} totalPages={result.totalPages} params={raw} fixedKeys={Object.keys(fixed ?? {})} />}
    </div>
  );
}

function Pagination({ page, totalPages, params, fixedKeys }: { page: number; totalPages: number; params: Record<string, string>; fixedKeys: string[] }) {
  const href = (p: number) => {
    const q = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([k]) => !fixedKeys.includes(k))));
    if (p > 1) q.set('page', String(p));
    else q.delete('page');
    const s = q.toString();
    return s ? `?${s}` : '?';
  };
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1);
  return (
    <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-1.5">
      {page > 1 && <Link href={href(page - 1)} rel="prev" className="rounded-full border border-line px-4 py-2 font-semibold hover:border-secondary">Previous</Link>}
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-1.5">
          {i > 0 && pages[i - 1]! < p - 1 && <span className="px-1 text-muted">…</span>}
          <Link href={href(p)} aria-current={p === page ? 'page' : undefined} className={`grid size-10 place-items-center rounded-full font-semibold ${p === page ? 'bg-primary text-on-primary' : 'hover:bg-mint/60'}`}>{p}</Link>
        </span>
      ))}
      {page < totalPages && <Link href={href(page + 1)} rel="next" className="rounded-full border border-line px-4 py-2 font-semibold hover:border-secondary">Next</Link>}
    </nav>
  );
}
