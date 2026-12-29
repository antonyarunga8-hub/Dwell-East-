import Image from 'next/image';
import Link from 'next/link';
import type { PublicProperty } from '@dwell-east/contracts';
import { priceLabel, propertySummary, STATUS_LABEL } from '@/lib/site';
import { FavouriteButton } from './favourite-button';

export function PropertyCard({ property: p, priority = false }: { property: PublicProperty; priority?: boolean }) {
  const img = p.media[0];
  return (
    <article className="group relative">
      <Link href={`/property/${p.slug}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius-lg)] bg-mint">
          {img ? (
            <Image src={img.url} alt={img.alt} fill priority={priority} sizes="(min-width:1024px) 380px, (min-width:640px) 50vw, 100vw" className="object-cover transition duration-500 group-hover:scale-[1.03]" />
          ) : (
            <div className="grid h-full place-items-center text-sm text-primary/70">No photos yet</div>
          )}
          <div className="absolute left-3 top-3 flex gap-1.5">
            <span className="rounded-full bg-surface/95 px-2.5 py-1 text-xs font-semibold text-ink shadow-sm">{p.listingType === 'RENT' ? 'For rent' : 'For sale'}</span>
            {p.verification === 'VERIFIED' && <span className="rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-on-primary">Verified</span>}
            {STATUS_LABEL[p.status] && <span className="rounded-full bg-brand/90 px-2.5 py-1 text-xs font-semibold text-white">{STATUS_LABEL[p.status]}</span>}
          </div>
        </div>
        <div className="px-1 pt-3">
          <p className="font-heading text-lg font-bold text-primary">{priceLabel(p, true)}</p>
          <h3 className="mt-0.5 line-clamp-1 font-semibold">{p.title}</h3>
          <p className="mt-0.5 text-sm text-muted">{propertySummary(p)}</p>
          <p className="mt-0.5 line-clamp-1 text-sm text-muted">{p.locationLabel}</p>
        </div>
      </Link>
      <div className="absolute right-3 top-3">
        <FavouriteButton propertyId={p.id} compact />
      </div>
    </article>
  );
}

export function PropertyGrid({ items }: { items: PublicProperty[] }) {
  return (
    <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((p, i) => <PropertyCard key={p.id} property={p} priority={i < 3} />)}
    </div>
  );
}
