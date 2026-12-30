import type { CampaignType, PipelineStage } from './marketing-department';
import type { ContentBrief, ContentFormat } from './marketing-content';
import type { NicheId } from './marketing-niches';
import type { TransitionMap } from './state-machine';

// ---------------- Campaigns ----------------
export const CAMPAIGN_STATUSES = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'ARCHIVED'] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];
export const CAMPAIGN_TRANSITIONS: TransitionMap<CampaignStatus> = {
  DRAFT: ['IN_REVIEW', 'ARCHIVED'],
  IN_REVIEW: ['APPROVED', 'DRAFT'],
  APPROVED: ['ACTIVE', 'DRAFT', 'ARCHIVED'],
  ACTIVE: ['PAUSED', 'COMPLETED'],
  PAUSED: ['ACTIVE', 'COMPLETED'],
  COMPLETED: ['ARCHIVED'],
  ARCHIVED: [],
};
export const CAMPAIGN_OBJECTIVES = ['LEAD_GENERATION', 'VIEWINGS', 'OWNER_ACQUISITION', 'AWARENESS', 'RETENTION'] as const;
export type CampaignObjective = (typeof CAMPAIGN_OBJECTIVES)[number];
export const MARKETING_CHANNELS = ['FACEBOOK', 'INSTAGRAM', 'TIKTOK', 'X', 'LINKEDIN', 'YOUTUBE', 'GOOGLE_ADS', 'EMAIL', 'WHATSAPP', 'SEO', 'OFFLINE'] as const;
export type MarketingChannel = (typeof MARKETING_CHANNELS)[number];

export interface Campaign {
  id: string;
  name: string;
  /** Unique, URL-safe. Used as utm_campaign; leads carrying it are attributed to this campaign. */
  code: string;
  objective: CampaignObjective;
  channels: MarketingChannel[];
  audience: string;
  budgetMinor: number;
  startsOn: string;
  endsOn: string;
  landingPath: string;
  status: CampaignStatus;
  ownerUid: string;
  approvedBy: string | null;
  reviewNote: string | null;
  /** Missing on campaigns made before the pipeline existed: they start at the brief. */
  type?: CampaignType;
  stage?: PipelineStage;
  pipelineDoneAt?: string | null;
  /** Page made for this campaign in the CMS. */
  landingPageId?: string | null;
  niche?: NicheId | null;
  /** Made from the 90-day plan. */
  planId?: string | null;
  createdAt: string;
  updatedAt: string;
}
/** Actual spend, entered from an invoice or platform bill. Append-only; corrections are negative entries. */
export interface CampaignSpend { id: string; campaignId: string; channel: MarketingChannel; amountMinor: number; spentOn: string; reference: string; recordedBy: string; at: string }

// ---------------- Attribution ----------------
export interface Attribution { utmSource: string | null; utmMedium: string | null; utmCampaign: string | null; utmContent: string | null; landingPath: string | null; referrerHost: string | null }
export type AcquisitionType = 'PAID' | 'ORGANIC' | 'EMAIL' | 'REFERRAL' | 'UNKNOWN';
const PAID = /^(cpc|ppc|paid|paid[-_]?social|paid[-_]?search|display|ads?)$/i;
const SEARCH = /(^|\.)(google|bing|duckduckgo|yahoo|ecosia)\./i;

/** UNKNOWN means we have no evidence of where the visitor came from; it is never guessed as organic. */
export function acquisitionType(a: Attribution | null | undefined): AcquisitionType {
  if (!a) return 'UNKNOWN';
  if (a.utmMedium && PAID.test(a.utmMedium)) return 'PAID';
  if (a.utmMedium?.toLowerCase() === 'email') return 'EMAIL';
  if (a.utmMedium?.toLowerCase() === 'organic' || (!a.utmSource && a.referrerHost && SEARCH.test(`${a.referrerHost}.`))) return 'ORGANIC';
  if (a.utmSource || a.referrerHost) return 'REFERRAL';
  return 'UNKNOWN';
}

const MEDIUM: Record<MarketingChannel, string> = { FACEBOOK: 'social', INSTAGRAM: 'social', TIKTOK: 'social', X: 'social', LINKEDIN: 'social', YOUTUBE: 'social', GOOGLE_ADS: 'cpc', EMAIL: 'email', WHATSAPP: 'messaging', SEO: 'organic', OFFLINE: 'offline' };
/** Path with campaign tags. Leads that arrive through it are attributed to the campaign. */
export function trackedPath(c: Pick<Campaign, 'code' | 'landingPath'>, channel: MarketingChannel, opts: { paid?: boolean; content?: string } = {}): string {
  const [path, query = ''] = c.landingPath.split('?');
  const q = new URLSearchParams(query);
  q.set('utm_source', channel.toLowerCase().replace('_', '-'));
  q.set('utm_medium', opts.paid && MEDIUM[channel] === 'social' ? 'paid-social' : MEDIUM[channel]);
  q.set('utm_campaign', c.code);
  if (opts.content) q.set('utm_content', opts.content);
  return `${path}?${q}`;
}

// ---------------- Social content calendar ----------------
export const POST_STATUSES = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHING', 'PUBLISHED', 'FAILED', 'CANCELLED'] as const;
export type PostStatus = (typeof POST_STATUSES)[number];
export const POST_TRANSITIONS: TransitionMap<PostStatus> = {
  DRAFT: ['IN_REVIEW', 'CANCELLED'],
  IN_REVIEW: ['APPROVED', 'DRAFT', 'CANCELLED'],
  APPROVED: ['PUBLISHING', 'PUBLISHED', 'FAILED', 'DRAFT', 'CANCELLED'],
  PUBLISHING: ['PUBLISHED', 'FAILED', 'APPROVED'],
  FAILED: ['APPROVED', 'PUBLISHED', 'CANCELLED'],
  PUBLISHED: [],
  CANCELLED: ['DRAFT'],
};
export const SOCIAL_PLATFORMS = ['FACEBOOK', 'INSTAGRAM', 'TIKTOK', 'X', 'LINKEDIN', 'YOUTUBE', 'WHATSAPP'] as const;
/** WHATSAPP is our public Channel, which people choose to follow. It never means messaging a person. */
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];
/** Caption limits applied before review so copy is not rejected at publishing time. */
export const PLATFORM_TEXT_LIMITS: Record<SocialPlatform, number> = { FACEBOOK: 5000, INSTAGRAM: 2200, TIKTOK: 2200, X: 280, LINKEDIN: 3000, YOUTUBE: 5000, WHATSAPP: 1024 };
export const PLATFORM_HOSTS: Record<SocialPlatform, string[]> = {
  FACEBOOK: ['facebook.com', 'fb.watch'], INSTAGRAM: ['instagram.com'], TIKTOK: ['tiktok.com'], X: ['x.com', 'twitter.com'], LINKEDIN: ['linkedin.com'], YOUTUBE: ['youtube.com', 'youtu.be'], WHATSAPP: ['whatsapp.com'],
};
export interface PostAsset { id: string; url: string; alt: string; mimeType: string }
export interface MarketingPost {
  id: string;
  campaignId: string | null;
  platform: SocialPlatform;
  title: string;
  text: string;
  linkPath: string | null;
  scheduledFor: string;
  status: PostStatus;
  assigneeUid: string;
  authorUid: string;
  approvedBy: string | null;
  reviewNote: string | null;
  assets?: PostAsset[];
  /** The post this is a version of, for another platform. */
  variantOf?: string | null;
  /** AUTOMATIC only where a connected account can publish; everything else is posted by a person. */
  publishMode?: 'MANUAL' | 'AUTOMATIC';
  attempts?: number;
  nextAttemptAt?: string | null;
  /** Proof of publication: the live URL on the platform. */
  publishedUrl: string | null;
  publishedAt: string | null;
  dueNotifiedAt: string | null;
  // Missing on posts made before the content studio existed.
  niche?: NicheId | null;
  format?: ContentFormat;
  brief?: ContentBrief | null;
  /** Who first wrote it: a person, the ready-made plan, or an AI draft that a person chose to use. */
  origin?: 'PERSON' | 'PLAN' | 'AI';
  aiRunId?: string | null;
  /** A listing this promotes. It must still be on the market when the post is approved and published. */
  propertyId?: string | null;
  /** Goes up by one with every edit; earlier versions are kept. */
  version?: number;
  /** Must be published first. */
  dependsOnId?: string | null;
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}
/** The post's link with campaign tags, so its enquiries are credited to the post. */
export const postPath = (p: Pick<MarketingPost, 'id' | 'linkPath' | 'platform'>, campaign: Campaign | null | undefined): string | null =>
  !p.linkPath ? null : campaign ? trackedPath({ code: campaign.code, landingPath: p.linkPath }, p.platform, { content: p.id }) : p.linkPath;
export function isPlatformUrl(platform: SocialPlatform, url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && PLATFORM_HOSTS[platform].some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
  } catch { return false; }
}

// ---------------- Marketing email ----------------
export const EMAIL_STATUSES = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'SENDING', 'SENT', 'CANCELLED'] as const;
export type MarketingEmailStatus = (typeof EMAIL_STATUSES)[number];
export const EMAIL_TRANSITIONS: TransitionMap<MarketingEmailStatus> = {
  DRAFT: ['IN_REVIEW', 'CANCELLED'],
  IN_REVIEW: ['APPROVED', 'DRAFT'],
  APPROVED: ['SENDING', 'DRAFT', 'CANCELLED'],
  SENDING: ['SENT', 'CANCELLED'],
  SENT: [],
  CANCELLED: [],
};
export interface EmailSegment { kind: 'ALL_OPTED_IN' | 'SAVED_SEARCH'; listingType: 'RENT' | 'SALE' | null; locationSlug: string | null }
export interface MarketingEmail {
  id: string;
  campaignId: string;
  subject: string;
  body: string;
  segment: EmailSegment;
  status: MarketingEmailStatus;
  authorUid: string;
  approvedBy: string | null;
  reviewNote: string | null;
  /** Last uid processed while SENDING (batches resume from here). */
  cursor: string | null;
  submitted: number;
  failed: number;
  unsubscribed: number;
  createdAt: string;
  updatedAt: string;
  sentAt: string | null;
}
export interface MarketingDelivery { id: string; emailId: string; uid: string; status: 'PENDING' | 'SUBMITTED' | 'FAILED'; reason: string | null; providerMessageId: string | null; unsubscribeToken: string; unsubscribedAt: string | null; at: string }
