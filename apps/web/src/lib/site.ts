import { formatCompactMoney, formatMoney } from '@dwell-east/utilities';
import { PROPERTY_TYPE_LABELS, type PropertyStatus } from '@dwell-east/domain';
import type { PublicProperty } from '@dwell-east/contracts';

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export function priceLabel(p: Pick<PublicProperty, 'priceMinor' | 'currency' | 'pricePeriod'>, compact = false) {
  const v = compact ? formatCompactMoney(p.priceMinor, p.currency) : formatMoney(p.priceMinor, p.currency);
  return p.pricePeriod === 'MONTH' ? `${v} / month` : v;
}

export function propertySummary(p: PublicProperty) {
  const beds = p.bedrooms === 0 ? 'Studio' : `${p.bedrooms} bed`;
  return `${beds} · ${p.bathrooms} bath · ${PROPERTY_TYPE_LABELS[p.propertyType]}`;
}

export const STATUS_LABEL: Partial<Record<PropertyStatus, string>> = {
  RESERVED: 'Reserved', RENTED: 'Rented', SOLD: 'Sold', UNAVAILABLE: 'Not currently available',
};

export const fmtDateTime = (iso: string) => new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' }).format(new Date(iso));
export const fmtDate = (iso: string) => new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeZone: 'Africa/Nairobi' }).format(new Date(iso));

export const humanise = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');
export const fmtMoneyMinor = (minor: number, currency = 'KES') => new Intl.NumberFormat('en-KE', { style: 'currency', currency, maximumFractionDigits: 0 }).format(minor / 100);

/** Customer-friendly wording for CRM stages (internal stage names are not shown to customers). */
export const CUSTOMER_STAGE_LABEL: Record<string, string> = {
  NEW: 'Sent', ASSIGNED: 'With an agent', CONTACTED: 'Agent in touch', QUALIFIED: 'In progress', VIEWING_REQUESTED: 'Viewing requested',
  VIEWING_SCHEDULED: 'Viewing booked', VIEWING_COMPLETED: 'Viewed', NEGOTIATION: 'In negotiation', CONVERTED: 'Completed', LOST: 'Closed',
};
type BadgeTone = 'green' | 'orange' | 'red' | 'neutral' | 'mint';
export const VIEWING_STATUS_TONE: Record<string, BadgeTone> = {
  REQUESTED: 'orange', CONFIRMED: 'green', RESCHEDULE_PROPOSED: 'mint', COMPLETED: 'neutral', NO_SHOW: 'red', CANCELLED: 'neutral', DECLINED: 'red',
};
export const PAYMENT_STATUS_TONE: Record<string, BadgeTone> = {
  INITIATED: 'orange', PENDING: 'orange', SUCCESSFUL: 'green', FAILED: 'red', CANCELLED: 'neutral', EXPIRED: 'neutral', REVERSED: 'neutral', RECONCILIATION_REQUIRED: 'mint',
};
export const PROPERTY_STATUS_TONE: Record<string, BadgeTone> = {
  DRAFT: 'neutral', PENDING_REVIEW: 'orange', AVAILABLE: 'green', RESERVED: 'mint', RENTED: 'mint', SOLD: 'mint', UNAVAILABLE: 'neutral', REJECTED: 'red', ARCHIVED: 'neutral',
};
export const CMS_TONE = { DRAFT: 'neutral', IN_REVIEW: 'orange', APPROVED: 'mint', SCHEDULED: 'mint', PUBLISHED: 'green', ARCHIVED: 'neutral' } as const;
export const SOURCING_STAGE_TONE = { NEW: 'orange', CONTACTED: 'mint', VERIFICATION: 'mint', NEGOTIATION: 'mint', PENDING_APPROVAL: 'orange', APPROVED: 'green', CONVERTED: 'green', REJECTED: 'red', LOST: 'neutral' } as const;
/** Campaigns, posts and marketing emails share these states. */
export const TASK_TONE: Record<string, BadgeTone> = { OPEN: 'orange', IN_PROGRESS: 'mint', DONE: 'green', CANCELLED: 'neutral' };
export const POST_STATE_TONE: Record<string, BadgeTone> = { DRAFT: 'neutral', AI_GENERATED: 'orange', AWAITING_REVIEW: 'orange', CHANGES_REQUESTED: 'orange', APPROVED: 'mint', SCHEDULED: 'mint', PUBLISHING: 'mint', PUBLISHED: 'green', FAILED: 'red', CANCELLED: 'neutral', ARCHIVED: 'neutral' };
export const POST_STATE_LABEL: Record<string, string> = { AI_GENERATED: 'AI draft', AWAITING_REVIEW: 'Waiting for review', APPROVED: 'Approved, post by hand', SCHEDULED: 'Scheduled' };
export const postStateLabel = (s: string) => POST_STATE_LABEL[s] ?? humanise(s);
export const MARKETING_TONE: Record<string, BadgeTone> = { DRAFT: 'neutral', IN_REVIEW: 'orange', APPROVED: 'mint', ACTIVE: 'green', PUBLISHING: 'mint', PUBLISHED: 'green', SENT: 'green', SENDING: 'mint', PAUSED: 'orange', FAILED: 'red', COMPLETED: 'neutral', CANCELLED: 'neutral', ARCHIVED: 'neutral' };
