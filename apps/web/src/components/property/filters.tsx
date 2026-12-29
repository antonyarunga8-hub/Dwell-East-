'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { AMENITIES, AMENITY_LABELS, FURNISHING, PROPERTY_TYPES, PROPERTY_TYPE_LABELS, type Location } from '@dwell-east/domain';
import { Button, Select, cx } from '@/components/ui';

const FURNISH_LABEL = { FURNISHED: 'Furnished', SEMI_FURNISHED: 'Semi-furnished', UNFURNISHED: 'Unfurnished' } as const;

/** URL-driven filters: every filter is a query param so results are shareable, crawlable and back-button friendly. */
export function Filters({ locations, total, fixedListingType }: { locations: Location[]; total: number; fixedListingType?: 'RENT' | 'SALE' }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [showMore, setShowMore] = useState(false);
  const amenities = new Set((sp.get('amenities') ?? '').split(',').filter(Boolean));

  function set(key: string, value: string | null) {
    const next = new URLSearchParams(sp);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    start(() => router.push(`${path}?${next}`, { scroll: false }));
  }
  const neighbourhoods = locations.filter((l) => l.level === 'NEIGHBOURHOOD').sort((a, b) => a.name.localeCompare(b.name));
  const activeCount = [...sp.keys()].filter((k) => !['page', 'sort', 'q'].includes(k)).length;

  return (
    <section aria-label="Filters" className={cx('card p-4 md:p-5', pending && 'opacity-80')}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {!fixedListingType && (
          <Select aria-label="Rent or buy" value={sp.get('listingType') ?? ''} onChange={(e) => set('listingType', e.target.value || null)}>
            <option value="">Rent or buy</option>
            <option value="RENT">To rent</option>
            <option value="SALE">For sale</option>
          </Select>
        )}
        <Select aria-label="Neighbourhood" value={sp.get('location') ?? ''} onChange={(e) => set('location', e.target.value || null)}>
          <option value="">Any area</option>
          {neighbourhoods.map((l) => <option key={l.id} value={l.slug}>{l.name}</option>)}
        </Select>
        <Select aria-label="Property type" value={sp.get('propertyType') ?? ''} onChange={(e) => set('propertyType', e.target.value || null)}>
          <option value="">Any type</option>
          {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{PROPERTY_TYPE_LABELS[t]}</option>)}
        </Select>
        <Select aria-label="Minimum bedrooms" value={sp.get('bedrooms') ?? ''} onChange={(e) => set('bedrooms', e.target.value || null)}>
          <option value="">Any beds</option>
          {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 0 ? 'Studio+' : `${n}+ beds`}</option>)}
        </Select>
        <PriceInput label="Min price (KES)" value={sp.get('minPrice') ?? ''} onCommit={(v) => set('minPrice', v)} />
        <PriceInput label="Max price (KES)" value={sp.get('maxPrice') ?? ''} onCommit={(v) => set('maxPrice', v)} />
      </div>
      {showMore && (
        <div className="animate-rise mt-4 grid gap-4 border-t border-line pt-4 md:grid-cols-[1fr_1fr_2fr]">
          <Select aria-label="Minimum bathrooms" value={sp.get('bathrooms') ?? ''} onChange={(e) => set('bathrooms', e.target.value || null)}>
            <option value="">Any baths</option>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+ baths</option>)}
          </Select>
          <Select aria-label="Furnishing" value={sp.get('furnishing') ?? ''} onChange={(e) => set('furnishing', e.target.value || null)}>
            <option value="">Any furnishing</option>
            {FURNISHING.map((f) => <option key={f} value={f}>{FURNISH_LABEL[f]}</option>)}
          </Select>
          <fieldset>
            <legend className="sr-only">Amenities</legend>
            <div className="flex flex-wrap gap-2">
              {AMENITIES.slice(0, 12).map((a) => {
                const on = amenities.has(a);
                return (
                  <button key={a} type="button" aria-pressed={on} onClick={() => { const n = new Set(amenities); if (on) n.delete(a); else n.add(a); set('amenities', [...n].join(',') || null); }} className={cx('rounded-full border px-3 py-1.5 text-sm transition', on ? 'border-primary bg-primary text-on-primary' : 'border-line hover:border-secondary')}>
                    {AMENITY_LABELS[a]}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setShowMore((s) => !s)} aria-expanded={showMore}>{showMore ? 'Fewer filters' : 'More filters'}</Button>
          {activeCount > 0 && <Button variant="ghost" size="sm" onClick={() => start(() => router.push(path))}>Clear all</Button>}
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted" aria-live="polite">{total} {total === 1 ? 'home' : 'homes'}</p>
          <Select aria-label="Sort" className="!w-auto !py-2 text-sm" value={sp.get('sort') ?? 'newest'} onChange={(e) => set('sort', e.target.value === 'newest' ? null : e.target.value)}>
            <option value="newest">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </Select>
        </div>
      </div>
    </section>
  );
}

function PriceInput({ label, value, onCommit }: { label: string; value: string; onCommit: (v: string | null) => void }) {
  const [v, setV] = useState(value);
  return (
    <input
      aria-label={label}
      placeholder={label}
      inputMode="numeric"
      className="field"
      value={v}
      onChange={(e) => setV(e.target.value.replace(/[^\d]/g, ''))}
      onBlur={() => v !== value && onCommit(v || null)}
      onKeyDown={(e) => e.key === 'Enter' && onCommit(v || null)}
    />
  );
}
