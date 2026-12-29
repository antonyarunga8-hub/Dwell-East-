import 'server-only';
import { unstable_cache } from 'next/cache';
import { cacheScope } from './cache-scope';
import type { CmsDocumentType, Agent, Property } from '@dwell-east/domain';
import type { PropertySearchInput } from '@dwell-east/validation';
import { getContext } from './container';
import { cacheTags } from './context';
import { COLLECTIONS } from './store/types';
import { getPublicPropertyDetail, toPublicAgent, toPublicProperty, allLocations } from './services/properties';
import { homepageListings, inventoryByLocation, searchProperties } from './services/search';
import { getPublished, listPublished, findRedirect, ROOT_PAGE_TYPES } from './services/cms';

/** Every cached read goes through here, so data from one database can never appear in another. */
const cached = <A extends unknown[], T>(fn: (...a: A) => Promise<T>, key: string[], options: { tags?: string[]; revalidate?: number }) =>
  unstable_cache(fn, [cacheScope(), ...key], options);

/**
 * Cached reads for public, server-rendered pages (ADR-001). Each entry is tagged so services can invalidate precisely
 * on change (property status, CMS publish) — the time-based revalidate is only a safety net.
 */
const HOUR = 3600;

export const getPropertyDetail = (slug: string) =>
  cached(async () => getPublicPropertyDetail(await getContext(), slug), ['property-detail', slug], { tags: [cacheTags.property(slug), cacheTags.search], revalidate: HOUR })();

export const getHomepageListings = cached(async () => homepageListings(await getContext()), ['homepage-listings'], { tags: [cacheTags.homepage, cacheTags.search], revalidate: 600 });

export const searchPublic = (input: PropertySearchInput) =>
  cached(async () => searchProperties(await getContext(), input), ['search', JSON.stringify(input)], { tags: [cacheTags.search], revalidate: 300 })();

export const getLocations = cached(async () => allLocations(await getContext()), ['locations'], { revalidate: HOUR * 6 });

export const getInventoryByLocation = cached(async () => Object.fromEntries(await inventoryByLocation(await getContext())), ['inventory-by-location'], { tags: [cacheTags.search], revalidate: 900 });

export const getCmsPublished = (type: CmsDocumentType, slug: string) =>
  cached(async () => getPublished(await getContext(), type, slug), ['cms', type, slug], { tags: [cacheTags.cms(`${type}:${slug}`), cacheTags.cmsAll], revalidate: HOUR })();

export const getCmsList = (type: CmsDocumentType) =>
  cached(async () => listPublished(await getContext(), type), ['cms-list', type], { tags: [cacheTags.cmsAll], revalidate: HOUR })();

/** The page published at /{slug}, whichever type it is. */
export async function getCmsRootType(slug: string): Promise<CmsDocumentType | null> {
  for (const type of ROOT_PAGE_TYPES) if (await getCmsPublished(type, slug)) return type;
  return null;
}

/** Site-wide content: the newest announcement, plus extra header and footer links (the buttons of call-to-action blocks). */
export async function getSiteChrome() {
  // Every page uses this, so a content failure costs the optional extras and never the page.
  const [banners, navigation, footer] = await Promise.all([getCmsList('BANNER'), getCmsList('NAVIGATION'), getCmsList('FOOTER')]).catch((e: Error) => {
    console.error('site chrome unavailable', e.message);
    return [[], [], []] as Awaited<ReturnType<typeof getCmsList>>[];
  }) as [Awaited<ReturnType<typeof getCmsList>>, Awaited<ReturnType<typeof getCmsList>>, Awaited<ReturnType<typeof getCmsList>>];
  const links = (docs: typeof footer) => docs.flatMap((d) => d.revision.blocks).flatMap((b) => (b.type === 'callToAction' ? [b.cta] : [])).slice(0, 6);
  const banner = banners.flatMap((d) => d.revision.blocks).find((b) => b.type === 'banner') ?? null;
  return { banner, navigation: links(navigation), footer: links(footer) };
}

export const getRedirect = (path: string) => cached(async () => findRedirect(await getContext(), path), ['redirect', path], { tags: ['redirects'], revalidate: HOUR })();

export const getAgentPage = (slug: string) =>
  cached(
    async () => {
      const ctx = await getContext();
      const [agent] = await ctx.store.query<Agent>(COLLECTIONS.agents, { where: [['slug', '==', slug], ['active', '==', true]], limit: 1 });
      if (!agent) return null;
      const listings = await ctx.store.query<Property>(COLLECTIONS.properties, { where: [['agentId', '==', agent.id], ['status', '==', 'AVAILABLE']], orderBy: [['publishedAt', 'desc']], limit: 24 });
      return { agent: toPublicAgent(agent, true), listings: listings.map(toPublicProperty) };
    },
    ['agent-page', slug],
    { tags: [cacheTags.search], revalidate: HOUR },
  )();

export const getSitemapEntries = cached(
  async () => {
    const ctx = await getContext();
    const props = await ctx.store.query<Property>(COLLECTIONS.properties, { where: [['status', '==', 'AVAILABLE']], limit: 10000 });
    const agents = await ctx.store.query<Agent>(COLLECTIONS.agents, { where: [['active', '==', true]], limit: 5000 });
    const articles = await listPublished(ctx, 'ARTICLE', 500);
    const guides = await listPublished(ctx, 'NEIGHBOURHOOD_GUIDE', 200);
    const pages = (await Promise.all(ROOT_PAGE_TYPES.map((t) => listPublished(ctx, t, 200)))).flat();
    return {
      properties: props.map((p) => ({ slug: p.slug, updatedAt: p.updatedAt })),
      agents: agents.filter((a) => props.some((p) => p.agentId === a.id)).map((a) => ({ slug: a.slug, updatedAt: a.updatedAt })),
      cms: [...articles, ...guides, ...pages].filter((c) => !c.revision.seo.noindex).map((c) => ({ type: c.document.type, slug: c.document.slug, updatedAt: c.document.publishedAt ?? c.document.updatedAt })),
    };
  },
  ['sitemap'],
  { tags: [cacheTags.sitemap], revalidate: HOUR },
);
