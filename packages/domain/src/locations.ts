import { slugify } from '@dwell-east/utilities';

/**
 * Structured Kenyan geography: County → Sub-county → Neighbourhood → Estate.
 * These are supported search targets, NOT claims of existing inventory.
 * Reference data is seeded into the `locations` collection and is editable by platform admins.
 */
export type LocationLevel = 'COUNTY' | 'SUB_COUNTY' | 'NEIGHBOURHOOD' | 'ESTATE';

export interface Location {
  id: string;
  slug: string;
  name: string;
  level: LocationLevel;
  parentId: string | null;
  /** Ancestor ids from county downwards; enables `array-contains` queries in Firestore. */
  path: string[];
  aliases: string[];
  countryCode: 'KE';
  centroid?: { lat: number; lng: number };
  /** Whether a public landing page exists. Only enabled once genuine content and inventory exist. */
  landingPageEnabled: boolean;
}

type Seed = { name: string; level: LocationLevel; parent?: string; aliases?: string[]; centroid?: { lat: number; lng: number } };

const SEED: Seed[] = [
  { name: 'Nairobi', level: 'COUNTY', aliases: ['Nairobi County', 'NBO'] },
  { name: 'Kiambu', level: 'COUNTY', aliases: ['Kiambu County'] },
  { name: 'Westlands Sub-county', level: 'SUB_COUNTY', parent: 'Nairobi' },
  { name: 'Dagoretti North', level: 'SUB_COUNTY', parent: 'Nairobi' },
  { name: "Lang'ata", level: 'SUB_COUNTY', parent: 'Nairobi', aliases: ['Langata'] },
  { name: 'Kasarani Sub-county', level: 'SUB_COUNTY', parent: 'Nairobi' },
  { name: 'Embakasi East', level: 'SUB_COUNTY', parent: 'Nairobi' },
  { name: 'Kiambaa', level: 'SUB_COUNTY', parent: 'Kiambu' },
  { name: 'Westlands', level: 'NEIGHBOURHOOD', parent: 'Westlands Sub-county', centroid: { lat: -1.2676, lng: 36.8108 } },
  { name: 'Parklands', level: 'NEIGHBOURHOOD', parent: 'Westlands Sub-county', centroid: { lat: -1.2607, lng: 36.8183 } },
  { name: 'Riverside', level: 'NEIGHBOURHOOD', parent: 'Westlands Sub-county', aliases: ['Riverside Drive'], centroid: { lat: -1.2735, lng: 36.8045 } },
  { name: 'Runda', level: 'NEIGHBOURHOOD', parent: 'Westlands Sub-county', centroid: { lat: -1.2183, lng: 36.8085 } },
  { name: 'Kilimani', level: 'NEIGHBOURHOOD', parent: 'Dagoretti North', aliases: ['Yaya'], centroid: { lat: -1.2906, lng: 36.7845 } },
  { name: 'Kileleshwa', level: 'NEIGHBOURHOOD', parent: 'Dagoretti North', centroid: { lat: -1.2794, lng: 36.7836 } },
  { name: 'Lavington', level: 'NEIGHBOURHOOD', parent: 'Dagoretti North', centroid: { lat: -1.2794, lng: 36.7678 } },
  { name: 'Karen', level: 'NEIGHBOURHOOD', parent: "Lang'ata", centroid: { lat: -1.3197, lng: 36.7076 } },
  { name: 'Kasarani', level: 'NEIGHBOURHOOD', parent: 'Kasarani Sub-county', centroid: { lat: -1.2219, lng: 36.8987 } },
  { name: 'Embakasi', level: 'NEIGHBOURHOOD', parent: 'Embakasi East', centroid: { lat: -1.3197, lng: 36.8947 } },
  { name: 'Ruaka', level: 'NEIGHBOURHOOD', parent: 'Kiambaa', centroid: { lat: -1.2061, lng: 36.7783 } },
];

function buildLocations(seed: Seed[]): Location[] {
  const byName = new Map<string, Location>();
  for (const s of seed) {
    const parent = s.parent ? byName.get(s.parent) : undefined;
    if (s.parent && !parent) throw new Error(`Location seed order error: ${s.name}`);
    const slug = slugify(s.name.replace(/ Sub-county$/, s.level === 'SUB_COUNTY' ? '-sub-county' : ''));
    const id = `loc_${slug}`;
    const loc: Location = {
      id,
      slug,
      name: s.name,
      level: s.level,
      parentId: parent?.id ?? null,
      path: parent ? [...parent.path, parent.id] : [],
      aliases: s.aliases ?? [],
      countryCode: 'KE',
      landingPageEnabled: false,
      ...(s.centroid ? { centroid: s.centroid } : {}),
    };
    byName.set(s.name, loc);
  }
  return [...byName.values()];
}

/** Reference geography used to seed the `locations` collection. */
export const REFERENCE_LOCATIONS: readonly Location[] = buildLocations(SEED);

/** The neighbourhoods surfaced as primary search targets. */
export const FEATURED_SEARCH_NEIGHBOURHOODS = [
  'Westlands', 'Kilimani', 'Kileleshwa', 'Lavington', 'Riverside', 'Parklands', 'Karen', 'Runda', 'Ruaka', 'Kasarani', 'Embakasi',
] as const;

export function normaliseLocationQuery(q: string): string {
  return q.trim().toLowerCase().replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ');
}

/** Resolve free text against names and aliases. Returns best matches, exact first. */
export function matchLocations(q: string, locations: readonly Location[] = REFERENCE_LOCATIONS, limit = 8): Location[] {
  const needle = normaliseLocationQuery(q);
  if (!needle) return [];
  const scored: { loc: Location; score: number }[] = [];
  for (const loc of locations) {
    const names = [loc.name, ...loc.aliases].map(normaliseLocationQuery);
    let score = 0;
    for (const n of names) {
      if (n === needle) score = Math.max(score, 3);
      else if (n.startsWith(needle)) score = Math.max(score, 2);
      else if (n.includes(needle)) score = Math.max(score, 1);
    }
    if (score > 0) scored.push({ loc, score: score + (loc.level === 'NEIGHBOURHOOD' ? 0.5 : 0) });
  }
  return scored.sort((a, b) => b.score - a.score || a.loc.name.localeCompare(b.loc.name)).slice(0, limit).map((s) => s.loc);
}
