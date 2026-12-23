import { matchLocations, normaliseLocationQuery, PROPERTY_TYPE_LABELS, type Property, type Location } from '@dwell-east/domain';
import type { PropertySearchInput } from '@dwell-east/validation';
import type { Page, PublicProperty, SearchSuggestion } from '@dwell-east/contracts';
import { toMinorUnits } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Where } from '../store/types';
import { allLocations, toPublicProperty } from './properties';

/**
 * Property search. Strategy (works within Firestore query limits, see documentation/database):
 *  - Equality filters (status, listingType, propertyType, furnishing) + one array-contains (locationPath) + price range run
 *    in Firestore against composite indexes.
 *  - Remaining filters (bedrooms, bathrooms, amenities, availability, free text) are applied in-process to a bounded
 *    candidate set (MAX_CANDIDATES). When inventory outgrows this, move search to a dedicated index (Typesense/Algolia),
 *    documented as a scale trigger.
 */
const MAX_CANDIDATES = 1000;

export async function searchProperties(ctx: ServiceContext, input: PropertySearchInput): Promise<Page<PublicProperty> & { resolvedLocation: Location | null }> {
  const locations = await allLocations(ctx);
  let location: Location | null = input.location ? (locations.find((l) => l.slug === input.location) ?? null) : null;
  let textTokens: string[] = [];
  if (input.q) {
    // A query that names a place becomes a structured location filter; the rest is matched against listing tokens.
    const needle = normaliseLocationQuery(input.q);
    const match = !location ? matchLocations(input.q, locations, 1)[0] : undefined;
    if (match && [match.name, ...match.aliases].some((n) => normaliseLocationQuery(n).startsWith(needle))) location = match;
    else textTokens = input.q.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
  }

  const where: Where[] = [['status', '==', 'AVAILABLE']];
  if (input.listingType) where.push(['listingType', '==', input.listingType]);
  if (input.propertyType) where.push(['propertyType', '==', input.propertyType]);
  if (input.furnishing) where.push(['furnishing', '==', input.furnishing]);
  if (location) where.push(['locationPath', 'array-contains', location.id]);
  if (input.minPrice != null) where.push(['priceMinor', '>=', toMinorUnits(input.minPrice)]);
  if (input.maxPrice != null) where.push(['priceMinor', '<=', toMinorUnits(input.maxPrice)]);

  const hasPriceRange = input.minPrice != null || input.maxPrice != null;
  const orderBy: [string, 'asc' | 'desc'][] =
    input.sort === 'price_asc' ? [['priceMinor', 'asc']] : input.sort === 'price_desc' ? [['priceMinor', 'desc']] : hasPriceRange ? [['priceMinor', 'asc'], ['publishedAt', 'desc']] : [['publishedAt', 'desc']];

  let rows = await ctx.store.query<Property>(COLLECTIONS.properties, { where, orderBy, limit: MAX_CANDIDATES });
  rows = rows.filter(
    (p) =>
      (input.bedrooms == null || p.bedrooms >= input.bedrooms) &&
      (input.bathrooms == null || p.bathrooms >= input.bathrooms) &&
      (!input.amenities?.length || input.amenities.every((a) => p.amenities.includes(a))) &&
      (!input.availableBy || !p.availableFrom || p.availableFrom <= input.availableBy) &&
      (textTokens.length === 0 || textTokens.every((t) => p.searchTokens.some((s) => s.startsWith(t)))),
  );
  if (input.sort === 'newest' && hasPriceRange) rows.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));

  const total = rows.length;
  const start = (input.page - 1) * input.pageSize;
  return {
    items: rows.slice(start, start + input.pageSize).map(toPublicProperty),
    page: input.page,
    pageSize: input.pageSize,
    total,
    totalPages: Math.ceil(total / input.pageSize),
    resolvedLocation: location,
  };
}

export async function searchSuggestions(ctx: ServiceContext, q: string): Promise<SearchSuggestion[]> {
  const trimmed = q.trim();
  if (trimmed.length < 2) return [];
  const locations = await allLocations(ctx);
  const locs: SearchSuggestion[] = matchLocations(trimmed, locations, 5)
    .filter((l) => l.level === 'NEIGHBOURHOOD' || l.level === 'ESTATE' || l.level === 'COUNTY')
    .map((l) => ({ kind: 'location', label: l.name, sublabel: l.level === 'COUNTY' ? 'County' : locations.find((p) => p.id === l.path[0])?.name, href: `/properties?location=${l.slug}` }));
  const token = trimmed.toLowerCase().split(/[^a-z0-9]+/)[0] ?? '';
  const props = token.length >= 2
    ? await ctx.store.query<Property>(COLLECTIONS.properties, { where: [['status', '==', 'AVAILABLE'], ['searchTokens', 'array-contains', token]], limit: 5 })
    : [];
  return [
    ...locs,
    ...props.map((p): SearchSuggestion => ({ kind: 'property', label: p.title, sublabel: `${PROPERTY_TYPE_LABELS[p.propertyType]} · ${p.locationLabel}`, href: `/property/${p.slug}` })),
  ].slice(0, 8);
}

/** Inventory counts per neighbourhood, used to decide which location landing pages have genuine content. */
export async function inventoryByLocation(ctx: ServiceContext): Promise<Map<string, number>> {
  const rows = await ctx.store.query<Pick<Property, 'locationPath'>>(COLLECTIONS.properties, { where: [['status', '==', 'AVAILABLE']], limit: 5000 });
  const counts = new Map<string, number>();
  for (const r of rows) for (const id of r.locationPath) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
}

export async function homepageListings(ctx: ServiceContext) {
  const [featured, recent] = await Promise.all([
    ctx.store.query<Property>(COLLECTIONS.properties, { where: [['status', '==', 'AVAILABLE'], ['featured', '==', true]], orderBy: [['publishedAt', 'desc']], limit: 6 }),
    ctx.store.query<Property>(COLLECTIONS.properties, { where: [['status', '==', 'AVAILABLE']], orderBy: [['publishedAt', 'desc']], limit: 8 }),
  ]);
  return { featured: featured.map(toPublicProperty), recent: recent.map(toPublicProperty) };
}
