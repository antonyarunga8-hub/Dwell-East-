import { z } from 'zod';
import {
  AMENITIES, FURNISHING, LISTING_TYPES, PROPERTY_TYPES, PROPERTY_STATUSES, LEAD_STAGES, LOST_REASONS, LEAD_SOURCES,
  TASK_TYPES, TASK_PRIORITIES, TASK_STATUSES, ACTIVITY_TYPES, CMS_DOCUMENT_TYPES, PAYMENT_PURPOSES, ROLES, isSafeHref,
} from '@dwell-east/domain';
import { normaliseKenyanMsisdn } from '@dwell-east/utilities';

const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);
export const kenyanPhone = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const n = normaliseKenyanMsisdn(v);
    if (!n) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid Kenyan mobile number, e.g. 0712 345 678' });
      return z.NEVER;
    }
    return n;
  });
const email = z.email().trim().toLowerCase().max(254);
const id = z.string().min(1).max(128).regex(/^[A-Za-z0-9_\-]+$/);
const safeHref = z.string().max(500).refine(isSafeHref, 'Only relative or https links are allowed');

// ---------------- Search ----------------
export const propertySearchSchema = z.object({
  q: z.string().trim().max(100).optional(),
  listingType: z.enum(LISTING_TYPES).optional(),
  propertyType: z.enum(PROPERTY_TYPES).optional(),
  location: z.string().trim().max(80).optional(), // location slug
  minPrice: z.coerce.number().int().min(0).optional(), // whole KES
  maxPrice: z.coerce.number().int().min(0).optional(),
  bedrooms: z.coerce.number().int().min(0).max(20).optional(), // minimum
  bathrooms: z.coerce.number().int().min(0).max(20).optional(),
  furnishing: z.enum(FURNISHING).optional(),
  amenities: z.preprocess((v) => (typeof v === 'string' ? v.split(',').filter(Boolean) : v), z.array(z.enum(AMENITIES)).max(10)).optional(),
  availableBy: z.iso.date().optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
  page: z.coerce.number().int().min(1).max(500).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
}).refine((v) => v.minPrice == null || v.maxPrice == null || v.minPrice <= v.maxPrice, { message: 'Minimum price exceeds maximum', path: ['minPrice'] });
export type PropertySearchInput = z.infer<typeof propertySearchSchema>;

// ---------------- Properties ----------------
export const propertyMediaInputSchema = z.object({
  id: id, url: z.url(), storagePath: z.string().max(500), width: z.number().int().positive(), height: z.number().int().positive(),
  alt: trimmed(3, 200), order: z.number().int().min(0), rightsAttested: z.literal(true, { message: 'You must confirm you hold the rights to this image' }),
});

export const propertyInputSchema = z.object({
  title: trimmed(10, 120),
  description: trimmed(80, 6000),
  listingType: z.enum(LISTING_TYPES),
  propertyType: z.enum(PROPERTY_TYPES),
  price: z.number().int().positive().max(10_000_000_000), // whole currency units
  currency: z.enum(['KES', 'USD']).default('KES'),
  pricePeriod: z.enum(['MONTH', 'TOTAL']),
  bedrooms: z.number().int().min(0).max(30),
  bathrooms: z.number().int().min(0).max(30),
  sizeSqm: z.number().positive().max(1_000_000).nullable().default(null),
  furnishing: z.enum(FURNISHING),
  amenities: z.array(z.enum(AMENITIES)).max(AMENITIES.length).default([]),
  locationId: id,
  estate: trimmed(2, 120).nullable().default(null),
  addressLine: trimmed(2, 200).nullable().default(null),
  geo: z.object({ lat: z.number().min(-5).max(5.5), lng: z.number().min(33.5).max(42) }).nullable().default(null), // Kenya bounding box
  media: z.array(propertyMediaInputSchema).max(40).default([]),
  availableFrom: z.iso.date().nullable().default(null),
}).refine((v) => (v.listingType === 'RENT' ? v.pricePeriod === 'MONTH' : v.pricePeriod === 'TOTAL'), { message: 'Rentals are priced per month; sales as a total', path: ['pricePeriod'] });
export type PropertyInput = z.infer<typeof propertyInputSchema>;

export const propertyStatusChangeSchema = z.object({
  to: z.enum(PROPERTY_STATUSES),
  note: trimmed(3, 1000).optional(),
});
export const moderationDecisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  reason: trimmed(5, 1000).optional(),
  verification: z.enum(['VERIFIED', 'VERIFICATION_FAILED', 'UNCHANGED']).default('UNCHANGED'),
  evidenceNote: trimmed(0, 2000).optional(),
}).refine((v) => v.decision === 'APPROVE' || !!v.reason, { message: 'A reason is required when rejecting', path: ['reason'] })
  .refine((v) => v.verification === 'UNCHANGED' || (v.evidenceNote ?? '').length >= 20, { message: 'Describe the evidence checked (at least 20 characters)', path: ['evidenceNote'] });

// ---------------- Enquiries, leads, viewings ----------------
export const enquiryInputSchema = z.object({
  propertyId: id,
  name: trimmed(2, 100),
  email: email.optional(),
  phone: kenyanPhone.optional(),
  message: trimmed(10, 2000),
  consentToContact: z.literal(true, { message: 'Please agree to be contacted about this property' }),
  source: z.enum(['WEB_ENQUIRY', 'MOBILE_ENQUIRY']).default('WEB_ENQUIRY'),
  /** Honeypot field: must be empty. */
  website: z.string().max(0).optional(),
}).refine((v) => v.email || v.phone, { message: 'Provide an email or phone number', path: ['email'] });
export type EnquiryInput = z.infer<typeof enquiryInputSchema>;

export const viewingRequestSchema = z.object({
  propertyId: id,
  startsAt: z.iso.datetime({ offset: true }),
  name: trimmed(2, 100),
  phone: kenyanPhone,
  email: email.optional(),
  note: trimmed(0, 1000).optional(),
});

export const viewingActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('CONFIRM') }),
  z.object({ action: z.literal('DECLINE'), reason: trimmed(3, 500) }),
  z.object({ action: z.literal('CANCEL'), reason: trimmed(3, 500) }),
  z.object({ action: z.literal('PROPOSE_RESCHEDULE'), startsAt: z.iso.datetime({ offset: true }) }),
  z.object({ action: z.literal('COMPLETE'), outcome: z.enum(['INTERESTED', 'NOT_INTERESTED', 'NEEDS_FOLLOW_UP']), notes: trimmed(0, 2000).optional() }),
  z.object({ action: z.literal('NO_SHOW') }),
]);

export const leadStageChangeSchema = z.object({
  to: z.enum(LEAD_STAGES),
  lostReason: z.enum(LOST_REASONS).optional(),
  note: trimmed(0, 2000).optional(),
});
export const leadAssignSchema = z.object({ agentId: id, reason: trimmed(3, 300).default('Manual assignment') });
export const leadCreateSchema = z.object({
  name: trimmed(2, 100), email: email.optional(), phone: kenyanPhone.optional(), source: z.enum(LEAD_SOURCES),
  campaign: trimmed(1, 100).optional(), propertyId: id.optional(), note: trimmed(0, 2000).optional(),
}).refine((v) => v.email || v.phone, { message: 'Provide an email or phone number', path: ['email'] });
export const activityInputSchema = z.object({
  type: z.enum(ACTIVITY_TYPES).refine((t) => !['STAGE_CHANGE', 'ASSIGNMENT', 'ENQUIRY', 'VIEWING', 'PAYMENT', 'TASK'].includes(t), 'System activity types cannot be logged manually'),
  summary: trimmed(3, 200),
  body: trimmed(0, 5000).optional(),
  customerVisible: z.boolean().default(false),
});
export const taskInputSchema = z.object({
  leadId: id.optional(), assigneeAgentId: id.optional(), type: z.enum(TASK_TYPES), title: trimmed(3, 200), notes: trimmed(0, 2000).optional(),
  priority: z.enum(TASK_PRIORITIES).default('MEDIUM'), dueAt: z.iso.datetime({ offset: true }), reminderAt: z.iso.datetime({ offset: true }).optional(),
});
export const taskUpdateSchema = z.object({ status: z.enum(TASK_STATUSES).optional(), dueAt: z.iso.datetime({ offset: true }).optional(), priority: z.enum(TASK_PRIORITIES).optional(), notes: trimmed(0, 2000).optional() });

// ---------------- Payments ----------------
export const paymentInitiateSchema = z.object({
  purpose: z.enum(PAYMENT_PURPOSES),
  propertyId: id,
  viewingId: id.optional(),
  phone: kenyanPhone,
  /** Client generates one per checkout attempt (UUID); retries reuse it. */
  idempotencyKey: z.string().uuid(),
});

// ---------------- Accounts & agencies ----------------
export const profileUpdateSchema = z.object({
  displayName: trimmed(2, 100).optional(),
  phone: kenyanPhone.nullable().optional(),
  notificationPreferences: z.object({ IN_APP: z.boolean(), EMAIL: z.boolean(), WHATSAPP: z.boolean(), PUSH: z.boolean(), marketing: z.boolean() }).partial().optional(),
  whatsappOptIn: z.boolean().optional(),
});
export const registrationCompleteSchema = z.object({
  displayName: trimmed(2, 100),
  phone: kenyanPhone.optional(),
  acceptTerms: z.literal(true, { message: 'You must accept the terms and privacy policy' }),
  marketingOptIn: z.boolean().default(false),
});
export const agencyApplicationSchema = z.object({
  name: trimmed(2, 120), description: trimmed(20, 3000), email, phone: kenyanPhone, registrationNumber: trimmed(3, 60).optional(),
});
export const agencyInviteSchema = z.object({ email, role: z.enum(['AGENT', 'AGENCY_ADMIN']) });
export const agentProfileSchema = z.object({
  displayName: trimmed(2, 100), bio: trimmed(0, 2000).default(''), phone: kenyanPhone, licenceNumber: trimmed(3, 60).optional(),
  acceptingLeads: z.boolean().default(true), serviceLocationIds: z.array(id).max(30).default([]),
});
export const roleAssignmentSchema = z.object({ uid: id, roles: z.array(z.enum(ROLES)).min(1) });
export const supportTicketSchema = z.object({
  email, subject: trimmed(3, 150), message: trimmed(10, 5000), category: z.enum(['ACCOUNT', 'LISTING', 'PAYMENT', 'PRIVACY', 'FRAUD_REPORT', 'OTHER']), website: z.string().max(0).optional(),
});

// ---------------- CMS ----------------
const cmsLink = z.object({ label: trimmed(1, 80), href: safeHref });
export const cmsBlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('hero'), heading: trimmed(2, 140), subheading: trimmed(0, 300).optional(), imageAssetId: id.optional(), cta: cmsLink.optional() }),
  z.object({ type: z.literal('richText'), markdown: z.string().max(50_000) }),
  z.object({ type: z.literal('image'), assetId: id, alt: trimmed(3, 200), caption: trimmed(0, 300).optional() }),
  z.object({ type: z.literal('gallery'), items: z.array(z.object({ assetId: id, alt: trimmed(3, 200) })).min(1).max(30) }),
  z.object({ type: z.literal('video'), provider: z.enum(['youtube', 'vimeo']), videoId: z.string().regex(/^[A-Za-z0-9_\-]{5,20}$/), title: trimmed(2, 140) }),
  z.object({ type: z.literal('propertyCollection'), heading: trimmed(2, 140), propertyIds: z.array(id).min(1).max(12) }),
  z.object({ type: z.literal('neighbourhoodHighlights'), heading: trimmed(2, 140), locationIds: z.array(id).min(1).max(12) }),
  z.object({ type: z.literal('featuredAgents'), heading: trimmed(2, 140), agentIds: z.array(id).min(1).max(12) }),
  z.object({ type: z.literal('articleList'), heading: trimmed(2, 140), articleIds: z.array(id).min(1).max(12) }),
  z.object({ type: z.literal('testimonial'), quote: trimmed(10, 1000), attribution: trimmed(2, 120), consentReference: trimmed(3, 120) }),
  z.object({ type: z.literal('callToAction'), heading: trimmed(2, 140), body: trimmed(0, 500).optional(), cta: cmsLink }),
  z.object({ type: z.literal('faq'), items: z.array(z.object({ question: trimmed(3, 300), answer: trimmed(3, 3000) })).min(1).max(50) }),
  z.object({ type: z.literal('banner'), message: trimmed(3, 200), tone: z.enum(['info', 'promo', 'warning']), cta: cmsLink.optional() }),
]);
export const cmsSeoSchema = z.object({
  title: trimmed(10, 70), description: trimmed(50, 170), canonicalPath: z.string().startsWith('/').max(300).optional(), noindex: z.boolean().optional(), ogImageAssetId: id.optional(),
});
export const cmsDocumentCreateSchema = z.object({
  type: z.enum(CMS_DOCUMENT_TYPES),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/, 'Lowercase words separated by hyphens').max(120),
  title: trimmed(3, 140),
});
export const cmsRevisionSchema = z.object({
  title: trimmed(3, 140), excerpt: trimmed(0, 400).optional(), coverAssetId: id.optional(), blocks: z.array(cmsBlockSchema).max(60), seo: cmsSeoSchema,
});
export const cmsWorkflowActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('SUBMIT_FOR_REVIEW') }),
  z.object({ action: z.literal('APPROVE'), note: trimmed(0, 1000).optional() }),
  z.object({ action: z.literal('REJECT'), note: trimmed(3, 1000) }),
  z.object({ action: z.literal('PUBLISH') }),
  z.object({ action: z.literal('SCHEDULE'), publishAt: z.iso.datetime({ offset: true }) }),
  z.object({ action: z.literal('UNPUBLISH') }),
  z.object({ action: z.literal('ARCHIVE') }),
  z.object({ action: z.literal('RESTORE_REVISION'), revisionId: id }),
]);
export const cmsRedirectSchema = z.object({
  fromPath: z.string().startsWith('/').max(300).refine((p) => !p.startsWith('/api') && !p.startsWith('/admin'), 'Cannot redirect system paths'),
  toPath: safeHref, permanent: z.boolean().default(true),
});

/** Flatten zod issues to a field → message map for forms (web + mobile). */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_';
    out[key] ??= issue.message;
  }
  return out;
}

export { z };

export const supportTicketUpdateSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']).optional(),
  assignToMe: z.boolean().optional(),
  note: trimmed(0, 2000).optional(),
}).refine((v) => v.status || v.assignToMe, { message: 'Nothing to update' });

// Request body types (what a client may send), shared by the API client, web and mobile so payloads are compile-checked
// against the exact schemas the server validates with.
export type EnquiryBody = z.input<typeof enquiryInputSchema>;
export type ViewingRequestBody = z.input<typeof viewingRequestSchema>;
export type ViewingActionBody = z.input<typeof viewingActionSchema>;
export type ProfileUpdateBody = z.input<typeof profileUpdateSchema>;
export type RegistrationCompleteBody = z.input<typeof registrationCompleteSchema>;
export type PaymentInitiateBody = z.input<typeof paymentInitiateSchema>;
export type LeadStageChangeBody = z.input<typeof leadStageChangeSchema>;
export type LeadAssignBody = z.input<typeof leadAssignSchema>;
export type ActivityBody = z.input<typeof activityInputSchema>;
export type TaskUpdateBody = z.input<typeof taskUpdateSchema>;
