/**
 * Maps a notification/web link (an app path such as /property/slug or /agent/leads/id) to the closest mobile screen.
 * Returns null for destinations with no mobile equivalent (admin) or anything that is not an app path.
 */
export function mobileRouteForLink(link: unknown): string | null {
  if (typeof link !== 'string' || !link.startsWith('/') || link.startsWith('//')) return null;
  const path = link.split(/[?#]/)[0]!;
  if (/^\/property\/[a-z0-9-]+$/.test(path)) return path;
  if (/^\/agent\/leads\/[A-Za-z0-9_-]+$/.test(path)) return path;
  if (/^\/account\/(viewings|payments|enquiries|support)$/.test(path) || /^\/agent\/(tasks|viewings)$/.test(path)) return path;
  if (path === '/account/saved') return '/saved';
  if (path === '/properties') return `/search${link.slice(path.length)}`; // search alerts keep their filters
  if (/^\/account\/enquiries\/[A-Za-z0-9_-]+$/.test(path)) return '/account/enquiries';
  if (path === '/agent' || path.startsWith('/agent/')) return '/agent';
  if (/^\/marketing\/(calendar|tasks|results|assistant)$/.test(path)) return path;
  if (/^\/marketing\/campaigns(\/|$)/.test(path)) return '/marketing/campaigns';
  if (/^\/marketing(\/|$)/.test(path)) return '/marketing';
  if (/^\/(admin|sourcing)(\/|$)/.test(path)) return null;
  return '/inbox';
}
