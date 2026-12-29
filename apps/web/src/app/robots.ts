import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  const production = process.env.APP_ENV === 'production';
  return {
    // Non-production deployments are never indexed.
    rules: production ? [{ userAgent: '*', allow: '/', disallow: ['/api/', '/account', '/agent', '/admin', '/sourcing', '/marketing', '/unsubscribe', '/sign-in', '/sign-up'] }] : [{ userAgent: '*', disallow: '/' }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
