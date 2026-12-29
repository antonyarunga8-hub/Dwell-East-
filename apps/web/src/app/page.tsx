import Link from 'next/link';
import { FEATURED_SEARCH_NEIGHBOURHOODS, PROPERTY_TYPE_LABELS } from '@dwell-east/domain';
import { slugify } from '@dwell-east/utilities';
import { SearchBar } from '@/components/property/search-bar';
import { PropertyGrid } from '@/components/property/property-card';
import { CmsBlocks } from '@/components/cms/blocks';
import { getCmsList, getCmsPublished, getHomepageListings, getInventoryByLocation, getLocations } from '@/server/public-data';

/** Homepage canonical (the root layout supplies title/description/OG defaults). */
export const metadata: import('next').Metadata = { alternates: { canonical: '/' } };

export const revalidate = 600;

const STEPS = [
  { n: '01', title: 'Search by neighbourhood', body: 'Filter by area, budget, bedrooms and the amenities you care about — water, backup power, parking.' },
  { n: '02', title: 'Talk to the listing agent', body: 'Send an enquiry or book a viewing slot. Your request goes straight to the agent responsible for the home.' },
  { n: '03', title: 'View, decide, move in', body: 'Track viewings and conversations from your account, on the web or on the Dwell East app.' },
];

export default async function HomePage() {
  const [{ featured, recent }, inventory, locations, homepage, guides] = await Promise.all([
    getHomepageListings(), getInventoryByLocation(), getLocations(), getCmsPublished('HOMEPAGE', 'home'), getCmsList('ARTICLE'),
  ]);
  const hoods = FEATURED_SEARCH_NEIGHBOURHOODS.map((name) => {
    const loc = locations.find((l) => l.name === name);
    return { name, slug: loc?.slug ?? slugify(name), count: loc ? (inventory[loc.id] ?? 0) : 0 };
  });
  const hasInventory = recent.length > 0;

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="absolute -right-32 -top-40 size-[560px] rounded-full bg-mint/70 blur-3xl" />
        <div aria-hidden className="absolute -left-24 top-48 size-[340px] rounded-full bg-accent-soft/80 blur-3xl" />
        <div className="container-page relative pb-16 pt-14 md:pb-24 md:pt-24">
          <p className="eyebrow animate-rise">Nairobi homes, without the guesswork</p>
          <h1 className="animate-rise mt-4 max-w-4xl text-[2.6rem] font-extrabold leading-[1.04] md:text-7xl">
            Find a place that <span className="text-secondary">feels like home</span> in Nairobi.
          </h1>
          <p className="animate-rise mt-6 max-w-2xl text-lg text-muted md:text-xl">Apartments, townhouses and family homes to rent or buy — listed by agents who know the estate, reviewed before they go live.</p>
          <div className="animate-rise mt-10 max-w-3xl"><SearchBar large /></div>
          <div className="mt-6 flex flex-wrap gap-2">
            {hoods.slice(0, 6).map((h) => (
              <Link key={h.name} href={`/properties?location=${h.slug}`} className="rounded-full border border-line bg-surface/80 px-4 py-1.5 text-sm font-medium hover:border-secondary">{h.name}</Link>
            ))}
          </div>
        </div>
      </section>

      {homepage && <div className="container-page"><CmsBlocks blocks={homepage.revision.blocks} /></div>}

      {/* Listings or honest empty state */}
      <section className="container-page mt-8">
        {hasInventory ? (
          <>
            {featured.length > 0 && (
              <div className="mb-16">
                <SectionHead eyebrow="Featured" title="Homes worth a closer look" href="/properties" />
                <PropertyGrid items={featured} />
              </div>
            )}
            <SectionHead eyebrow="Just listed" title="Recently added" href="/properties?sort=newest" />
            <PropertyGrid items={recent.slice(0, 6)} />
          </>
        ) : (
          <div className="grid items-center gap-8 rounded-[var(--radius-xl)] bg-primary px-6 py-12 text-on-primary md:grid-cols-[1.4fr_1fr] md:px-12">
            <div>
              <p className="eyebrow !text-accent">Launching in Nairobi</p>
              <h2 className="mt-3 text-3xl font-extrabold md:text-4xl">Our first homes are being reviewed.</h2>
              <p className="mt-3 max-w-xl text-white/80">Every listing on Dwell East is checked by our team before it goes live, so you won't find filler here. Create an account to save searches and be first to hear when homes in your area are listed.</p>
            </div>
            <div className="flex flex-wrap gap-3 md:justify-end">
              <Link href="/sign-up" className="rounded-full bg-accent px-6 py-3 font-semibold text-[#202D2A]">Create an account</Link>
              <Link href="/list-your-property" className="rounded-full border border-white/30 px-6 py-3 font-semibold">List a property</Link>
            </div>
          </div>
        )}
      </section>

      {/* Neighbourhoods */}
      <section className="container-page mt-24">
        <SectionHead eyebrow="Neighbourhoods" title="Start with where you want to live" href="/neighbourhoods" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-6">
          {hoods.map((h, i) => (
            <Link key={h.name} href={`/properties?location=${h.slug}`} className={`group rounded-[var(--radius-lg)] border border-line p-5 transition hover:-translate-y-0.5 hover:border-secondary ${i % 5 === 0 ? 'bg-mint/60' : i % 3 === 0 ? 'bg-accent-soft/60' : 'bg-surface'}`}>
              <p className="font-heading text-lg font-bold">{h.name}</p>
              <p className="mt-1 text-sm text-muted">{h.count > 0 ? `${h.count} ${h.count === 1 ? 'home' : 'homes'}` : 'Explore area'}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="container-page mt-24">
        <SectionHead eyebrow="Browse by type" title="What kind of space?" />
        <div className="flex flex-wrap gap-2">
          {(['APARTMENT', 'TOWNHOUSE', 'MAISONETTE', 'HOUSE', 'BUNGALOW', 'VILLA', 'STUDIO', 'BEDSITTER', 'LAND', 'OFFICE', 'COMMERCIAL'] as const).map((t) => (
            <Link key={t} href={`/properties?propertyType=${t}`} className="rounded-full border border-line bg-surface px-5 py-2.5 font-medium hover:border-secondary hover:bg-mint/40">{PROPERTY_TYPE_LABELS[t]}</Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="container-page mt-24">
        <div className="grid gap-10 md:grid-cols-[1fr_2fr]">
          <div>
            <p className="eyebrow">How Dwell East works</p>
            <h2 className="mt-3 text-3xl font-extrabold md:text-4xl">Calm, clear and honest — from search to keys.</h2>
          </div>
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="card p-6">
                <p className="font-heading text-sm font-bold text-accent">{s.n}</p>
                <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-[15px] text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Trust */}
      <section className="container-page mt-24">
        <div className="grid gap-6 rounded-[var(--radius-xl)] border border-line bg-surface p-8 md:grid-cols-3 md:p-12">
          <div>
            <p className="eyebrow">Trust & verification</p>
            <h2 className="mt-3 text-2xl font-extrabold">What our badges actually mean</h2>
          </div>
          <div>
            <h3 className="font-bold">Reviewed listing</h3>
            <p className="mt-2 text-[15px] text-muted">Every public listing has been reviewed by the Dwell East team for accuracy, photo rights and completeness before going live.</p>
          </div>
          <div>
            <h3 className="font-bold">Verified badge</h3>
            <p className="mt-2 text-[15px] text-muted">Shown only after our team has checked supporting documents for that specific listing or agent. No badge means that check hasn't been completed.</p>
          </div>
        </div>
      </section>

      {/* Agents CTA + guides */}
      <section className="container-page mt-24 grid gap-6 md:grid-cols-2">
        <div className="rounded-[var(--radius-xl)] bg-accent-soft p-8 md:p-10">
          <p className="eyebrow !text-[#7a4a17]">For agents & agencies</p>
          <h2 className="mt-3 text-2xl font-extrabold md:text-3xl">A CRM built around real Nairobi viewings.</h2>
          <p className="mt-3 text-[#5c4022]">Leads, viewing calendar, follow-ups and team routing in one workspace — on web and mobile.</p>
          <Link href="/for-agents" className="mt-6 inline-flex rounded-full bg-primary px-6 py-3 font-semibold text-on-primary">List with Dwell East</Link>
        </div>
        <div className="card p-8 md:p-10">
          <p className="eyebrow">Guides</p>
          {guides.length > 0 ? (
            <ul className="mt-4 divide-y divide-line">
              {guides.slice(0, 4).map((g) => (
                <li key={g.document.id}><Link href={`/guides/${g.document.slug}`} className="block py-3 font-semibold hover:text-secondary">{g.revision.title}</Link></li>
              ))}
            </ul>
          ) : (
            <>
              <h2 className="mt-3 text-2xl font-extrabold">Neighbourhood guides are on the way.</h2>
              <p className="mt-3 text-muted">We're writing practical guides on renting and buying in Nairobi. Check back soon.</p>
            </>
          )}
        </div>
      </section>
    </>
  );
}

function SectionHead({ eyebrow, title, href }: { eyebrow: string; title: string; href?: string }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-2 text-3xl font-extrabold md:text-4xl">{title}</h2>
      </div>
      {href && <Link href={href} className="hidden shrink-0 rounded-full border border-line px-4 py-2 text-sm font-semibold hover:border-secondary md:inline-flex">View all</Link>}
    </div>
  );
}
