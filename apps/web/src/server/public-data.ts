import 'server-only';
import { unstable_cache } from 'next/cache';
import type { CmsDocumentType, Agent, Property } from '@dwell-east/domain';
import type { PropertySearchInput } from '@dwell-east/validation';
import { getContext } from './container';
import { cacheTags } from './context';
import { COLLECTIONS } from './store/types';
import { getPublicPropertyDetail, toPublicAgent, toPublicProperty, allLocations } from './services/properties';
import { homepageListings, inventoryByLocation, searchProperties } from './services/search';
import { getPublished, listPublished, findRedirect } from './services/cms';

/**
 * Cached reads for public, server-rendered pages (ADR-001). Each entry is tagged so services can invalidate precisely
 * on change (property status, CMS publish) — the time-based revalidate is only a safety net.
 */
const HOUR = 3600;

export const getPropertyDetail = (slug: string) =>
  unstable_cache(async () => getPublicPropertyDetail(await getContext(), slug), ['property-detail', slug], { tags: [cacheTags.property(slug), cacheTags.search], revalidate: HOUR })();

export const getHomepageListings = unstable_cache(async () => homepageListings(await getContext()), ['homepage-listings'], { tags: [cacheTags.homepage, cacheTags.search], revalidate: 600 });

export const searchPublic = (input: PropertySearchInput) =>
  unstable_cache(async () => searchProperties(await getContext(), input), ['search', JSON.stringify(input)], { tags: [cacheTags.search], revalidate: 300 })();

export const getLocations = unstable_cache(async () => allLocations(await getContext()), ['locations'], { revalidate: HOUR * 6 });

export const getInventoryByLocation = unstable_cache(async () => Object.fromEntries(await inventoryByLocation(await getContext())), ['inventory-by-location'], { tags: [cacheTags.search], revalidate: 900 });

export const getCmsPublished = (type: CmsDocumentType, slug: string) =>
  unstable_cache(async () => getPublished(await getContext(), type, slug), ['cms', type, slug], { tags: [cacheTags.cms(`${type}:${slug}`), cacheTags.cmsAll], revalidate: HOUR })();

export const getCmsList = (type: CmsDocumentType) =>
  unstable_cache(async () => listPublished(await getContext(), type), ['cms-list', type], { tags: [cacheTags.cmsAll], revalidate: HOUR })();

export const getRedirect = (path: string) => unstable_cache(async () => findRedirect(await getContext(), path), ['redirect', path], { tags: ['redirects'], revalidate: HOUR })();

export const getAgentPage = (slug: string) =>
  unstable_cache(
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

export const getSitemapEntries = unstable_cache(
  async () => {
    const ctx = await getContext();
    const props = await ctx.store.query<Property>(COLLECTIONS.properties, { where: [['status', '==', 'AVAILABLE']], limit: 10000 });
    const agents = await ctx.store.query<Agent>(COLLECTIONS.agents, { where: [['active', '==', true]], limit: 5000 });
    const articles = await listPublished(ctx, 'ARTICLE', 500);
    const guides = await listPublished(ctx, 'NEIGHBOURHOOD_GUIDE', 200);
    const pages = await listPublished(ctx, 'PAGE', 200);
    return {
      properties: props.map((p) => ({ slug: p.slug, updatedAt: p.updatedAt })),
      agents: agents.filter((a) => props.some((p) => p.agentId === a.id)).map((a) => ({ slug: a.slug, updatedAt: a.updatedAt })),
      cms: [...articles, ...guides, ...pages].filter((c) => !c.revision.seo.noindex).map((c) => ({ type: c.document.type, slug: c.document.slug, updatedAt: c.document.publishedAt ?? c.document.updatedAt })),
    };
  },
  ['sitemap'],
  { tags: [cacheTags.sitemap], revalidate: HOUR },
);
