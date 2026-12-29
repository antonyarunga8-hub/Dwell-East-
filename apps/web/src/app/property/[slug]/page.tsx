import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { AMENITY_LABELS, PROPERTY_TYPE_LABELS, isIndexable } from '@dwell-east/domain';
import { getPropertyDetail } from '@/server/public-data';
import { Gallery } from '@/components/property/gallery';
import { ContactPanel } from '@/components/property/contact-panel';
import { PropertyGrid } from '@/components/property/property-card';
import { STATUS_LABEL, fmtDate, priceLabel, siteUrl } from '@/lib/site';

type Props = { params: Promise<{ slug: string }> };

/** ISR: pages render on first request and are cached; property changes invalidate via revalidateTag. */
export const revalidate = 3600;
export async function generateStaticParams() {
  return [];
}

const FURNISH = { FURNISHED: 'Furnished', SEMI_FURNISHED: 'Semi-furnished', UNFURNISHED: 'Unfurnished' } as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await getPropertyDetail((await params).slug);
  if (!d) return { title: 'Property not found', robots: { index: false } };
  const p = d.property;
  const description = `${p.bedrooms ? `${p.bedrooms}-bedroom ` : ''}${PROPERTY_TYPE_LABELS[p.propertyType].toLowerCase()} ${p.listingType === 'RENT' ? 'to rent' : 'for sale'} in ${p.locationLabel} — ${priceLabel(p)}. ${p.description.slice(0, 90)}`.slice(0, 160);
  return {
    title: `${p.title} — ${p.locationLabel}`,
    description,
    alternates: { canonical: `/property/${p.slug}` },
    robots: isIndexable(p.status) ? undefined : { index: false, follow: true },
    openGraph: { title: p.title, description, url: `/property/${p.slug}`, images: p.media.slice(0, 1).map((m) => ({ url: m.url, width: m.width, height: m.height, alt: m.alt })) },
  };
}

export default async function PropertyPage({ params }: Props) {
  const { slug } = await params;
  const d = await getPropertyDetail(slug);
  if (!d) notFound();
  const { property: p, agent, agency, location, similar } = d;
  if (p.slug !== slug) permanentRedirect(`/property/${p.slug}`); // id or old slug → canonical slug

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: p.title,
    description: p.description.slice(0, 500),
    url: `${siteUrl()}/property/${p.slug}`,
    datePosted: p.publishedAt ?? undefined,
    image: p.media.slice(0, 5).map((m) => m.url),
    offers: { '@type': 'Offer', price: p.priceMinor / 100, priceCurrency: p.currency, availability: p.status === 'AVAILABLE' ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut', businessFunction: p.listingType === 'RENT' ? 'http://purl.org/goodrelations/v1#LeaseOut' : 'http://purl.org/goodrelations/v1#Sell' },
    about: {
      '@type': p.propertyType === 'APARTMENT' || p.propertyType === 'STUDIO' || p.propertyType === 'BEDSITTER' ? 'Apartment' : p.propertyType === 'LAND' ? 'Place' : 'SingleFamilyResidence',
      numberOfRooms: p.bedrooms || undefined,
      numberOfBathroomsTotal: p.bathrooms || undefined,
      floorSize: p.sizeSqm ? { '@type': 'QuantitativeValue', value: p.sizeSqm, unitCode: 'MTK' } : undefined,
      address: { '@type': 'PostalAddress', addressLocality: location?.name, addressRegion: 'Nairobi', addressCountry: 'KE' },
      geo: p.geo ? { '@type': 'GeoCoordinates', latitude: p.geo.lat, longitude: p.geo.lng } : undefined,
    },
  };

  const facts = [
    ['Type', PROPERTY_TYPE_LABELS[p.propertyType]],
    ['Bedrooms', p.bedrooms === 0 ? 'Studio' : String(p.bedrooms)],
    ['Bathrooms', String(p.bathrooms)],
    ...(p.sizeSqm ? [['Size', `${p.sizeSqm} m²`]] : []),
    ['Furnishing', FURNISH[p.furnishing]],
    ['Available', p.availableFrom ? `From ${fmtDate(p.availableFrom)}` : p.status === 'AVAILABLE' ? 'Now' : (STATUS_LABEL[p.status] ?? p.status)],
  ];

  return (
    <article className="container-page pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
        <Link href="/properties" className="hover:text-ink">Homes</Link>
        <span className="mx-2">/</span>
        <Link href={p.listingType === 'RENT' ? '/properties/for-rent' : '/properties/for-sale'} className="hover:text-ink">{p.listingType === 'RENT' ? 'To rent' : 'For sale'}</Link>
        {location && <><span className="mx-2">/</span><Link href={`/properties/${location.slug}`} className="hover:text-ink">{location.name}</Link></>}
      </nav>
      {STATUS_LABEL[p.status] && (
        <div role="status" className="mb-4 rounded-[var(--radius-md)] bg-accent-soft px-4 py-3 font-medium text-accent-ink">This home is {STATUS_LABEL[p.status]!.toLowerCase()}. It's shown for reference only.</div>
      )}
      <Gallery media={p.media} title={p.title} />
      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-mint px-3 py-1 text-sm font-semibold text-primary-dark">{p.listingType === 'RENT' ? 'For rent' : 'For sale'}</span>
            {p.verification === 'VERIFIED' ? (
              <span className="rounded-full bg-primary px-3 py-1 text-sm font-semibold text-on-primary" title="Supporting documents checked by Dwell East">Verified listing</span>
            ) : (
              <span className="rounded-full border border-line px-3 py-1 text-sm text-muted" title="Reviewed for accuracy; document verification not completed">Reviewed listing</span>
            )}
          </div>
          <h1 className="mt-4 text-3xl font-extrabold md:text-5xl">{p.title}</h1>
          <p className="mt-2 text-lg text-muted">{p.locationLabel}</p>
          <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-lg)] border border-line bg-line sm:grid-cols-3">
            {facts.map(([k, v]) => (
              <div key={k} className="bg-surface p-4">
                <dt className="text-sm text-muted">{k}</dt>
                <dd className="mt-1 font-heading text-lg font-bold">{v}</dd>
              </div>
            ))}
          </dl>
          <section className="mt-10">
            <h2 className="text-2xl font-bold">About this home</h2>
            <div className="mt-4 whitespace-pre-line text-lg leading-relaxed text-ink/90">{p.description}</div>
          </section>
          {p.amenities.length > 0 && (
            <section className="mt-10">
              <h2 className="text-2xl font-bold">Amenities</h2>
              <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
                {p.amenities.map((a) => <li key={a} className="flex items-center gap-2"><span className="text-secondary" aria-hidden>✓</span>{AMENITY_LABELS[a]}</li>)}
              </ul>
            </section>
          )}
          {p.geo && (
            <section className="mt-10">
              <h2 className="text-2xl font-bold">Location</h2>
              <p className="mt-2 text-muted">Approximate location — exact address shared by the agent.</p>
              <iframe
                title={`Map of ${p.locationLabel}`}
                loading="lazy"
                className="mt-4 h-72 w-full rounded-[var(--radius-lg)] border border-line"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${p.geo.lng - 0.01},${p.geo.lat - 0.007},${p.geo.lng + 0.01},${p.geo.lat + 0.007}&layer=mapnik`}
              />
            </section>
          )}
          {agency && (
            <section className="mt-10 card p-6">
              <p className="text-sm text-muted">Listed by</p>
              <p className="mt-1 text-lg font-bold">{agency.name}</p>
              {agency.description && <p className="mt-2 text-muted">{agency.description.slice(0, 240)}</p>}
            </section>
          )}
        </div>
        <div><ContactPanel property={p} agent={agent} /></div>
      </div>
      {similar.length > 0 && (
        <section className="mt-20">
          <h2 className="mb-6 text-3xl font-extrabold">Similar homes nearby</h2>
          <PropertyGrid items={similar.slice(0, 3)} />
        </section>
      )}
    </article>
  );
}
