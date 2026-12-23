import type { TransitionMap } from './state-machine';

export const CMS_STATUSES = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED'] as const;
export type CmsStatus = (typeof CMS_STATUSES)[number];

export const CMS_TRANSITIONS: TransitionMap<CmsStatus> = {
  DRAFT: ['IN_REVIEW', 'ARCHIVED'],
  IN_REVIEW: ['APPROVED', 'DRAFT'], // DRAFT = rejected / returned to author
  APPROVED: ['SCHEDULED', 'PUBLISHED', 'DRAFT'],
  SCHEDULED: ['PUBLISHED', 'APPROVED'],
  PUBLISHED: ['ARCHIVED', 'DRAFT'], // DRAFT = new revision being edited; live version stays until re-published
  ARCHIVED: ['DRAFT'],
};

export const CMS_DOCUMENT_TYPES = ['PAGE', 'ARTICLE', 'NEIGHBOURHOOD_GUIDE', 'LANDING_PAGE', 'FAQ', 'BANNER', 'NAVIGATION', 'FOOTER', 'HOMEPAGE'] as const;
export type CmsDocumentType = (typeof CMS_DOCUMENT_TYPES)[number];

/**
 * Content blocks are typed data, rendered by trusted components. No raw HTML or scripts are accepted: rich text is a
 * restricted markdown subset rendered without HTML passthrough.
 */
export type CmsBlock =
  | { type: 'hero'; heading: string; subheading?: string; imageAssetId?: string; cta?: CmsLink }
  | { type: 'richText'; markdown: string }
  | { type: 'image'; assetId: string; alt: string; caption?: string }
  | { type: 'gallery'; items: { assetId: string; alt: string }[] }
  | { type: 'video'; provider: 'youtube' | 'vimeo'; videoId: string; title: string }
  | { type: 'propertyCollection'; heading: string; propertyIds: string[] }
  | { type: 'neighbourhoodHighlights'; heading: string; locationIds: string[] }
  | { type: 'featuredAgents'; heading: string; agentIds: string[] }
  | { type: 'articleList'; heading: string; articleIds: string[] }
  | { type: 'testimonial'; quote: string; attribution: string; consentReference: string }
  | { type: 'callToAction'; heading: string; body?: string; cta: CmsLink }
  | { type: 'faq'; items: { question: string; answer: string }[] }
  | { type: 'banner'; message: string; tone: 'info' | 'promo' | 'warning'; cta?: CmsLink };

export interface CmsLink {
  label: string;
  href: string;
}

export interface CmsSeo {
  title: string;
  description: string;
  canonicalPath?: string;
  noindex?: boolean;
  ogImageAssetId?: string;
}

/** Only relative paths or https URLs; blocks javascript:/data: links injected through CMS content. */
export function isSafeHref(href: string): boolean {
  if (href.startsWith('/') && !href.startsWith('//')) return true;
  try {
    const u = new URL(href);
    return u.protocol === 'https:' || u.protocol === 'mailto:' || u.protocol === 'tel:';
  } catch {
    return false;
  }
}

export function isPubliclyVisible(status: CmsStatus): boolean {
  return status === 'PUBLISHED';
}
