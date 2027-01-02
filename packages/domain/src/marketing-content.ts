import type { MarketingPost, SocialPlatform } from './marketing';

// ---------------- Where a statement comes from ----------------
/** Used by research, AI output and content briefs. Only VERIFIED_FACT may be presented as fact, and it needs a source. */
export const STATEMENT_KINDS = ['VERIFIED_FACT', 'USER_PROVIDED', 'AI_SUGGESTION', 'HYPOTHESIS', 'MISSING'] as const;
export type StatementKind = (typeof STATEMENT_KINDS)[number];
export const STATEMENT_LABELS: Record<StatementKind, string> = { VERIFIED_FACT: 'Verified fact', USER_PROVIDED: 'Provided by staff', AI_SUGGESTION: 'AI suggestion', HYPOTHESIS: 'Research hypothesis', MISSING: 'Missing information' };

// ---------------- Content briefs ----------------
export const CONTENT_FORMATS = ['SINGLE_IMAGE', 'CAROUSEL', 'REEL', 'SHORT_VIDEO', 'LONG_VIDEO', 'STORY', 'EDUCATIONAL', 'PROPERTY_LISTING', 'NEWSLETTER', 'SEO_ARTICLE', 'WHATSAPP_UPDATE', 'THOUGHT_LEADERSHIP', 'COMMUNITY'] as const;
export type ContentFormat = (typeof CONTENT_FORMATS)[number];
export interface ContentSource { title: string; url: string | null; checkedOn: string }
/** Everything a person needs to make, check and measure one piece of content. */
export interface ContentBrief {
  objective: string;
  audience: string;
  cta: string;
  hashtags: string[];
  visual: string;
  /** Slides for a carousel, or scenes for a video. */
  script: string[];
  assetsNeeded: string[];
  altText: string;
  sources: ContentSource[];
  measurement: string;
}

/** What people see. Stored states stay few; the rest is worked out from what has happened to the post. */
export const POST_STATES = ['DRAFT', 'AI_GENERATED', 'AWAITING_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'SCHEDULED', 'PUBLISHING', 'PUBLISHED', 'FAILED', 'CANCELLED', 'ARCHIVED'] as const;
export type PostState = (typeof POST_STATES)[number];
export function postState(p: Pick<MarketingPost, 'status' | 'reviewNote' | 'origin' | 'version' | 'archivedAt' | 'publishMode'>): PostState {
  if (p.archivedAt) return 'ARCHIVED';
  switch (p.status) {
    case 'DRAFT': return p.reviewNote ? 'CHANGES_REQUESTED' : p.origin === 'AI' && (p.version ?? 1) === 1 ? 'AI_GENERATED' : 'DRAFT';
    case 'IN_REVIEW': return 'AWAITING_REVIEW';
    // Scheduled means it will go out by itself. An approved post that a person must publish is only approved.
    case 'APPROVED': return p.publishMode === 'AUTOMATIC' ? 'SCHEDULED' : 'APPROVED';
    default: return p.status;
  }
}

// ---------------- Checks before review ----------------
const PROMISES: [RegExp, string][] = [
  [/guarantee[ds]?\s+(?:\w+\s+){0,2}(returns?|profits?|income|yields?|appreciation|rent)/i, 'It promises a return. Nobody can promise that'],
  [/risk[- ]free|can(?:'|’)?t lose|no risk/i, 'It says there is no risk'],
  [/(double|triple)\s+your\s+money/i, 'It promises a return. Nobody can promise that'],
  [/(verified|guaranteed|genuine|clean)\s+title/i, 'It says a title is verified. Dwell East does not verify legal title'],
];
/** Reasons a piece of content must not be approved. Applies to people’s work and AI drafts alike. */
export function contentBlockers(text: string): string[] {
  const out = PROMISES.filter(([re]) => re.test(text)).map(([, why]) => why);
  if (/\{\{|\}\}|\[(?:add|insert|your|tbc|tbd|price|location|name)[^\]]*\]|lorem ipsum/i.test(text)) out.push('It still has a gap to fill in');
  return [...new Set(out)];
}
/** Money amounts and percentages in a draft that appear nowhere in the material it was given. */
export function unsupportedFigures(text: string, material: string): string[] {
  const figures = text.match(/(?:KES|KSh|Ksh|USD|\$)\s?[\d,.]*\d(?:\s?(?:million|billion|[mkb])\b)?|\d[\d,.]*\s?(?:%|per ?cent)/gi) ?? [];
  const digits = (s: string) => s.replace(/[^\d.]/g, '').replace(/\.$/, '');
  const known = new Set((material.match(/\d[\d,.]*/g) ?? []).map(digits));
  return [...new Set(figures.filter((f) => !known.has(digits(f))))];
}

// ---------------- Planning ----------------
const CLASH_MS = 60 * 60_000;
type Slot = Pick<MarketingPost, 'id' | 'platform' | 'scheduledFor' | 'status' | 'title'>;
/** Live posts on one platform within an hour of each other compete for the same people. */
export function findClashes<T extends Slot>(posts: T[]): Map<string, T[]> {
  const out = new Map<string, T[]>();
  const live = posts.filter((p) => ['DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHING'].includes(p.status)).sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));
  for (const [i, a] of live.entries()) {
    for (const b of live.slice(i + 1)) {
      if (Date.parse(b.scheduledFor) - Date.parse(a.scheduledFor) >= CLASH_MS) break;
      if (a.platform !== b.platform) continue;
      out.set(a.id, [...(out.get(a.id) ?? []), b]);
      out.set(b.id, [...(out.get(b.id) ?? []), a]);
    }
  }
  return out;
}
/** Work should be approved a day before it goes out. */
export const approvalDue = (scheduledFor: string) => new Date(Date.parse(scheduledFor) - 24 * 3600_000).toISOString();

/** Starting times to try, in Nairobi. They are assumptions until our own results say otherwise. */
export const STARTING_TIMES: Record<SocialPlatform, string> = { LINKEDIN: '08:00', INSTAGRAM: '12:30', FACEBOOK: '10:00', TIKTOK: '18:30', YOUTUBE: '17:00', X: '09:00', WHATSAPP: '11:00' };
export const TIMES_BASIS = 'A starting assumption. No results have been recorded for this yet, so test it and compare.';

// ---------------- Brand ----------------
export interface BrandProfile {
  voice: string;
  messages: string[];
  ctas: string[];
  avoid: string[];
  hashtags: string[];
  usageRules: string[];
  /** Library images approved as logos. */
  logoAssetIds: string[];
  version: number;
  updatedBy: string | null;
  updatedAt: string | null;
}
/** Taken from the wording, colours and type already used on the website. The official logo is in assets/brand; a manager records and approves it here before it is used in posts. */
export const DEFAULT_BRAND: BrandProfile = {
  voice: 'Calm, clear and practical. We write the way a helpful person talks: short sentences, everyday words, no pressure. We say what we know, and say so when we do not know.',
  messages: ['Search homes to rent and buy across Nairobi neighbourhoods.', 'Talk to an agent, book a viewing and keep track of the places you like.', 'Owners can offer us a home to list.'],
  ctas: ['Browse homes to rent', 'Browse homes for sale', 'Book a viewing', 'Save a search', 'List your property', 'Ask us a question'],
  avoid: ['Promises about returns or price growth', 'Saying a title or owner is verified', 'Prices, sizes or photos that are not from the live listing', 'Pressure such as “last chance” or “act now”', 'Naming a customer without their written consent'],
  hashtags: ['DwellEast', 'NairobiHomes'],
  usageRules: ['Use only images we have the right to use.', 'Label AI-made images, and never use one to show a property.', 'Keep text readable: dark green on ivory or white, never orange text on white.', 'Describe every image for people who cannot see it.'],
  logoAssetIds: [], version: 0, updatedBy: null, updatedAt: null,
};
/** Artwork sizes we design to. Platforms change these, so check the platform’s own guide before a large production run. */
export const ARTWORK_SIZES: { platform: SocialPlatform; use: string; size: string }[] = [
  { platform: 'INSTAGRAM', use: 'Feed image or carousel', size: '1080 × 1350' }, { platform: 'INSTAGRAM', use: 'Reel or story', size: '1080 × 1920' },
  { platform: 'FACEBOOK', use: 'Feed image', size: '1080 × 1350' }, { platform: 'FACEBOOK', use: 'Link image', size: '1200 × 630' },
  { platform: 'LINKEDIN', use: 'Feed image', size: '1200 × 1200' }, { platform: 'LINKEDIN', use: 'Link image', size: '1200 × 627' },
  { platform: 'TIKTOK', use: 'Video', size: '1080 × 1920' }, { platform: 'YOUTUBE', use: 'Video', size: '1920 × 1080' }, { platform: 'YOUTUBE', use: 'Thumbnail', size: '1280 × 720' },
  { platform: 'X', use: 'Feed image', size: '1600 × 900' }, { platform: 'WHATSAPP', use: 'Channel image', size: '1080 × 1080' },
];

export const ASSET_KINDS = ['PROPERTY_PHOTO', 'LOCATION_PHOTO', 'PEOPLE', 'GRAPHIC', 'LOGO', 'ICON', 'OTHER'] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];
/** What we know about a library image. Older images have none. They can still be used if the uploader confirmed our right to use them. */
export interface AssetRecord {
  kind: AssetKind;
  source: string;
  usageRights: string;
  usageEndsOn: string | null;
  aiGenerated: boolean;
  campaignId: string | null;
  platforms: SocialPlatform[];
  locationSlug: string | null;
  madeOn: string | null;
  version: number;
  approvedBy: string | null;
  approvedAt: string | null;
  updatedBy: string;
  updatedAt: string;
}

// ---------------- Discussion and history ----------------
export const COMMENT_SUBJECTS = ['marketing_post', 'marketing_task', 'campaign'] as const;
export type CommentSubject = (typeof COMMENT_SUBJECTS)[number];
export interface MarketingComment { id: string; subjectKind: CommentSubject; subjectId: string; body: string; byUid: string; at: string }
/** A post as it was before an edit. */
export interface PostRevision { id: string; postId: string; version: number; title: string; text: string; brief: ContentBrief | null; assetIds: string[]; replacedBy: string; at: string }

/** Caption written only from a live listing’s own details. */
export function listingCaption(p: { title: string; listingType: 'RENT' | 'SALE'; priceLabel: string; bedrooms: number; bathrooms: number; sizeSqm: number | null; locationLabel: string; amenities: string[] }): string {
  const rooms = [p.bedrooms ? `${p.bedrooms} bedroom${p.bedrooms > 1 ? 's' : ''}` : null, p.bathrooms ? `${p.bathrooms} bathroom${p.bathrooms > 1 ? 's' : ''}` : null, p.sizeSqm ? `${p.sizeSqm} m²` : null].filter(Boolean).join(', ');
  return [`${p.title}`, `${p.listingType === 'RENT' ? 'To rent' : 'For sale'} in ${p.locationLabel}: ${p.priceLabel}.`, rooms && `${rooms}.`, p.amenities.length ? `It has ${p.amenities.slice(0, 5).join(', ').toLowerCase()}.` : null, 'See the photos and book a viewing on Dwell East.'].filter(Boolean).join('\n\n');
}
