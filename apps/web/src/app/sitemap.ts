import type { MetadataRoute } from 'next';
import { getInventoryByLocation, getLocations, getSitemapEntries } from '@/server/public-data';
import { siteUrl } from '@/lib/site';

export const revalidate = 3600;

/** Only genuinely useful, indexable URLs: available listings, active agents with listings, published CMS content and locations with inventory. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [e, inv, locs] = await Promise.all([getSitemapEntries(), getInventoryByLocation(), getLocations()]);
  const cmsPath = (type: string, slug: string) => (type === 'ARTICLE' ? `/guides/${slug}` : type === 'NEIGHBOURHOOD_GUIDE' ? `/neighbourhoods/${slug}` : `/${slug}`);
  return [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/properties/for-rent`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/properties/for-sale`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/list-your-property`, changeFrequency: 'monthly', priority: 0.6 },
    ...locs.filter((l) => (inv[l.id] ?? 0) >= 3 && l.level === 'NEIGHBOURHOOD').map((l) => ({ url: `${base}/properties/${l.slug}`, changeFrequency: 'daily' as const, priority: 0.8 })),
    ...e.properties.map((p) => ({ url: `${base}/property/${p.slug}`, lastModified: p.updatedAt, changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...e.agents.map((a) => ({ url: `${base}/agents/${a.slug}`, lastModified: a.updatedAt, priority: 0.4 })),
    ...e.cms.map((c) => ({ url: `${base}${cmsPath(c.type, c.slug)}`, lastModified: c.updatedAt, priority: 0.5 })),
  ];
}
