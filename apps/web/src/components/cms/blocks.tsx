import Link from 'next/link';
import type { CmsBlock } from '@dwell-east/domain';
import { isSafeHref } from '@dwell-east/domain';
import { getContext } from '@/server/container';
import { COLLECTIONS } from '@/server/store/types';
import type { Property, Location } from '@dwell-east/domain';
import { toPublicProperty } from '@/server/services/properties';
import { PropertyGrid } from '@/components/property/property-card';
import { Markdown } from './markdown';

/** Server renderer for validated CMS blocks. No raw HTML is ever rendered from CMS content. */
export async function CmsBlocks({ blocks }: { blocks: CmsBlock[] }) {
  return <div className="grid gap-12">{await Promise.all(blocks.map((b, i) => <Block key={i} block={b} />))}</div>;
}

async function Block({ block: b }: { block: CmsBlock }) {
  switch (b.type) {
    case 'hero':
      return (
        <section className="rounded-[var(--radius-xl)] bg-mint/60 px-6 py-14 md:px-12">
          <h2 className="max-w-3xl text-4xl font-extrabold">{b.heading}</h2>
          {b.subheading && <p className="mt-3 max-w-2xl text-lg text-muted">{b.subheading}</p>}
          {b.cta && isSafeHref(b.cta.href) && <Link href={b.cta.href} className="mt-6 inline-flex rounded-full bg-primary px-6 py-3 font-semibold text-on-primary">{b.cta.label}</Link>}
        </section>
      );
    case 'richText':
      return <div className="prose-de max-w-3xl text-lg"><Markdown source={b.markdown} /></div>;
    case 'image':
    case 'gallery':
      // Media assets resolve to URLs via media_assets; rendered as plain images (assets are uploaded by staff with rights attestation).
      return <MediaBlock ids={b.type === 'image' ? [b.assetId] : b.items.map((i) => i.assetId)} alts={b.type === 'image' ? [b.alt] : b.items.map((i) => i.alt)} caption={b.type === 'image' ? b.caption : undefined} />;
    case 'video':
      return (
        <div className="aspect-video overflow-hidden rounded-[var(--radius-xl)]">
          <iframe
            title={b.title}
            className="size-full"
            loading="lazy"
            allow="encrypted-media; picture-in-picture"
            src={b.provider === 'youtube' ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.videoId)}` : `https://player.vimeo.com/video/${encodeURIComponent(b.videoId)}`}
          />
        </div>
      );
    case 'propertyCollection': {
      const ctx = await getContext();
      const props = (await ctx.store.getMany<Property>(COLLECTIONS.properties, b.propertyIds)).filter((p) => p.status === 'AVAILABLE');
      if (props.length === 0) return null; // never show stale/unavailable selections
      return (
        <section>
          <h2 className="mb-6 text-3xl font-extrabold">{b.heading}</h2>
          <PropertyGrid items={props.map(toPublicProperty)} />
        </section>
      );
    }
    case 'neighbourhoodHighlights': {
      const ctx = await getContext();
      const locs = await ctx.store.getMany<Location>(COLLECTIONS.locations, b.locationIds);
      return (
        <section>
          <h2 className="mb-6 text-3xl font-extrabold">{b.heading}</h2>
          <div className="flex flex-wrap gap-2">{locs.map((l) => <Link key={l.id} href={`/properties?location=${l.slug}`} className="rounded-full border border-line px-4 py-2 hover:border-secondary">{l.name}</Link>)}</div>
        </section>
      );
    }
    case 'testimonial':
      return (
        <figure className="card max-w-3xl p-8">
          <blockquote className="font-heading text-2xl font-semibold leading-snug">“{b.quote}”</blockquote>
          <figcaption className="mt-4 text-muted">— {b.attribution}</figcaption>
        </figure>
      );
    case 'callToAction':
      return (
        <section className="flex flex-col items-start gap-4 rounded-[var(--radius-xl)] bg-primary p-10 text-on-primary md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold">{b.heading}</h2>
            {b.body && <p className="mt-2 text-white/80">{b.body}</p>}
          </div>
          {isSafeHref(b.cta.href) && <Link href={b.cta.href} className="rounded-full bg-accent px-6 py-3 font-semibold text-[#202D2A]">{b.cta.label}</Link>}
        </section>
      );
    case 'faq':
      return (
        <section className="max-w-3xl">
          {b.items.map((f, i) => (
            <details key={i} className="group border-b border-line py-4">
              <summary className="cursor-pointer list-none font-semibold">{f.question}</summary>
              <div className="prose-de mt-2 text-muted"><Markdown source={f.answer} /></div>
            </details>
          ))}
        </section>
      );
    case 'banner':
      return (
        <div className={`flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] px-5 py-3 ${b.tone === 'promo' ? 'bg-accent-soft' : b.tone === 'warning' ? 'bg-warning/15' : 'bg-mint/60'}`}>
          <p className="font-medium">{b.message}</p>
          {b.cta && isSafeHref(b.cta.href) && <Link href={b.cta.href} className="font-semibold underline">{b.cta.label}</Link>}
        </div>
      );
    case 'featuredAgents':
    case 'articleList':
      return null; // rendered by dedicated pages; kept in schema for editors
  }
}

async function MediaBlock({ ids, alts, caption }: { ids: string[]; alts: string[]; caption?: string }) {
  const ctx = await getContext();
  const assets = await ctx.store.getMany<{ id: string; url: string }>(COLLECTIONS.mediaAssets, ids);
  if (!assets.length) return null;
  return (
    <figure className={assets.length > 1 ? 'grid gap-3 md:grid-cols-2' : ''}>
      {assets.map((a, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={a.id} src={a.url} alt={alts[i] ?? ''} loading="lazy" className="w-full rounded-[var(--radius-xl)] object-cover" />
      ))}
      {caption && <figcaption className="mt-2 text-sm text-muted">{caption}</figcaption>}
    </figure>
  );
}
