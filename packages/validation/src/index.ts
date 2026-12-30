import { z } from 'zod';
import {
  AMENITIES, FURNISHING, LISTING_TYPES, PROPERTY_TYPES, PROPERTY_STATUSES, LEAD_STAGES, LOST_REASONS, LEAD_SOURCES,
  TASK_TYPES, TASK_PRIORITIES, TASK_STATUSES, ACTIVITY_TYPES, CMS_DOCUMENT_TYPES, PAYMENT_PURPOSES, ROLES, isSafeHref,
  SOURCING_CHANNELS, SOURCING_CONTACT_ROLES, SOURCING_CHECKS, SOURCING_LOST_REASONS, SOURCING_STAGES, NOTIFICATION_CHANNELS,
  CAMPAIGN_OBJECTIVES, MARKETING_CHANNELS, SOCIAL_PLATFORMS, PLATFORM_TEXT_LIMITS, CAMPAIGN_TYPES, PIPELINE_STAGES, MARKETING_RESPONSIBILITY_KEYS, MARKETING_TASK_STATUSES,
  AI_TASK_KEYS, ASSET_KINDS, COMMENT_SUBJECTS, CONTENT_FORMATS, DEFAULT_AUTOMATION_RULES, EVIDENCE_QUALITY, EVIDENCE_SOURCES, NICHE_FIELD_KEYS, NICHE_IDS, NICHE_STATUSES, STATEMENT_KINDS, isMonday, type NicheField,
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

// ---------------- Attribution ----------------
const utm = z.string().trim().max(120).nullable().default(null);
/** First-touch campaign data captured from the landing URL. Client-supplied, so used for reporting only. */
export const attributionSchema = z.object({ utmSource: utm, utmMedium: utm, utmCampaign: utm, utmContent: utm, landingPath: z.string().max(300).nullable().default(null), referrerHost: z.string().max(200).nullable().default(null) });

// ---------------- Enquiries, leads, viewings ----------------
export const enquiryInputSchema = z.object({
  propertyId: id,
  name: trimmed(2, 100),
  email: email.optional(),
  phone: kenyanPhone.optional(),
  message: trimmed(10, 2000),
  consentToContact: z.literal(true, { message: 'Please agree to be contacted about this property' }),
  source: z.enum(['WEB_ENQUIRY', 'MOBILE_ENQUIRY']).default('WEB_ENQUIRY'),
  attribution: attributionSchema.optional(),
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
  attribution: attributionSchema.optional(),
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

// ---------------- Lead capture, saved searches, time off, commission ----------------
export const manualLeadSchema = leadCreateSchema.and(z.object({ consentToContact: z.literal(true, { message: 'Confirm the customer agreed to be contacted' }) }));
export const savedSearchSchema = z.object({ name: trimmed(2, 80), query: propertySearchSchema, alertsEnabled: z.boolean().default(true) });
export const savedSearchUpdateSchema = z.object({ alertsEnabled: z.boolean() });
export const timeOffSchema = z.object({ startsAt: z.iso.datetime({ offset: true }), endsAt: z.iso.datetime({ offset: true }), reason: trimmed(0, 200).optional() })
  .refine((v) => new Date(v.endsAt) > new Date(v.startsAt), { message: 'End must be after start', path: ['endsAt'] })
  .refine((v) => new Date(v.endsAt).getTime() - new Date(v.startsAt).getTime() <= 90 * 86400_000, { message: 'Time off can cover up to 90 days', path: ['endsAt'] });
const money = z.number().positive().max(10_000_000_000);
export const commissionCreateSchema = z.object({ leadId: id, dealValue: money, ratePercent: z.number().min(0).max(100), referralFee: z.number().min(0).max(1_000_000_000).default(0), note: trimmed(0, 1000).optional() });
export const commissionActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('APPROVE') }),
  z.object({ action: z.literal('MARK_PAID'), paymentReference: trimmed(4, 80) }),
  z.object({ action: z.literal('VOID'), note: trimmed(3, 1000) }),
]);
export const automationRuleUpdateSchema = z.object({
  enabled: z.boolean(),
  /** Per-action overrides, by position. Only delay and channels are editable; triggers and templates are fixed in code. */
  actions: z.array(z.object({ index: z.number().int().min(0).max(10), dueInMinutes: z.number().int().min(5).max(60 * 24 * 30).optional(), channels: z.array(z.enum(NOTIFICATION_CHANNELS)).min(1).optional() })).max(10).default([]),
});
export const supportReplySchema = z.object({ body: trimmed(2, 5000) });

export const periodSchema = z.object({ from: z.iso.date(), to: z.iso.date() }).refine((v) => v.from <= v.to, { message: 'Start must not be after the end', path: ['from'] });
export const erasureDecisionSchema = z.discriminatedUnion('decision', [z.object({ decision: z.literal('ERASE') }), z.object({ decision: z.literal('DECLINE'), reason: trimmed(5, 500) })]);

// ---------------- Sourcing ----------------
const homeFields = {
  listingType: z.enum(LISTING_TYPES), propertyType: z.enum(PROPERTY_TYPES), locationId: id, estate: trimmed(2, 120).nullable().default(null), unit: trimmed(1, 60).nullable().default(null),
  bedrooms: z.number().int().min(0).max(30), bathrooms: z.number().int().min(0).max(30), askingPrice: money.nullable().default(null),
};
export const ownerEnquirySchema = z.object({
  ...homeFields, name: trimmed(2, 100), phone: kenyanPhone, email: email.optional(), role: z.enum(SOURCING_CONTACT_ROLES), notes: trimmed(0, 2000).optional(),
  consentToContact: z.literal(true, { message: 'Please agree to be contacted about your property' }), attribution: attributionSchema.optional(), website: z.string().max(0).optional(),
});
export const opportunityInputSchema = z.object({
  ...homeFields, channel: z.enum(SOURCING_CHANNELS).refine((c) => c !== 'OWNER_WEBSITE', 'Website enquiries are recorded automatically'),
  contact: z.object({ name: trimmed(2, 100), phone: kenyanPhone.nullable().default(null), email: email.nullable().default(null), role: z.enum(SOURCING_CONTACT_ROLES), consentToContact: z.boolean().default(false) }).refine((v) => v.phone || v.email, { message: 'Provide a phone number or email', path: ['phone'] }),
  referrer: z.object({ name: trimmed(2, 100), phone: kenyanPhone.nullable().default(null), agentId: id.nullable().default(null) }).nullable().default(null),
  notes: trimmed(0, 2000).nullable().default(null),
}).refine((v) => !['AGENT_REFERRAL', 'PARTNER_REFERRAL'].includes(v.channel) || !!v.referrer, { message: 'Say who referred this property', path: ['referrer'] });
export const sourcingActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ASSIGN'), uid: id }),
  z.object({ action: z.literal('MOVE'), to: z.enum(SOURCING_STAGES), note: trimmed(0, 2000).optional(), lostReason: z.enum(SOURCING_LOST_REASONS).optional() }),
  z.object({ action: z.literal('LOG'), type: z.enum(['NOTE', 'CALL', 'SITE_VISIT', 'NEGOTIATION']), summary: trimmed(3, 200), body: trimmed(0, 5000).optional(), offer: money.optional() }),
  z.object({ action: z.literal('CHECK'), check: z.enum(SOURCING_CHECKS), status: z.enum(['PASSED', 'FAILED']), note: trimmed(20, 2000) }),
  z.object({ action: z.literal('SET_TERMS'), commissionPercent: z.number().min(0).max(100).optional(), commissionFixed: money.optional(), referralFee: z.number().min(0).max(1_000_000_000).optional(), note: trimmed(0, 1000).optional() }),
  z.object({ action: z.literal('SET_PRICE'), askingPrice: money }),
  z.object({ action: z.literal('FOLLOW_UP'), at: z.iso.datetime({ offset: true }).nullable(), note: trimmed(0, 300).optional() }),
  z.object({ action: z.literal('RESOLVE_DUPLICATES'), note: trimmed(10, 1000) }),
  z.object({ action: z.literal('CONVERT'), agentId: id, title: trimmed(10, 120), description: trimmed(80, 6000), furnishing: z.enum(FURNISHING), sizeSqm: z.number().positive().max(1_000_000).nullable().default(null), amenities: z.array(z.enum(AMENITIES)).default([]) }),
]);
export type OwnerEnquiryBody = z.input<typeof ownerEnquirySchema>;
export type OpportunityBody = z.input<typeof opportunityInputSchema>;
export type SourcingActionBody = z.input<typeof sourcingActionSchema>;

// ---------------- Marketing ----------------
const sitePath = z.string().trim().max(300).refine((p) => p.startsWith('/') && !p.startsWith('//'), 'Use a path on this site, e.g. /properties/for-rent');
export const campaignInputSchema = z.object({
  name: trimmed(3, 120), code: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase letters, numbers and hyphens').min(3).max(60),
  objective: z.enum(CAMPAIGN_OBJECTIVES), channels: z.array(z.enum(MARKETING_CHANNELS)).min(1, 'Choose at least one channel'), audience: trimmed(5, 1000),
  budget: z.number().min(0).max(1_000_000_000), startsOn: z.iso.date(), endsOn: z.iso.date(), landingPath: sitePath,
  type: z.enum(CAMPAIGN_TYPES).default('LEAD_GENERATION'), createLandingPage: z.boolean().default(false),
}).refine((v) => v.endsOn >= v.startsOn, { message: 'End date must not be before the start', path: ['endsOn'] });
export const reviewActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('SUBMIT') }), z.object({ action: z.literal('APPROVE') }), z.object({ action: z.literal('RETURN'), note: trimmed(3, 1000) }),
]);
export const campaignActionSchema = z.discriminatedUnion('action', [
  ...reviewActionSchema.options, z.object({ action: z.literal('ACTIVATE') }), z.object({ action: z.literal('PAUSE') }), z.object({ action: z.literal('COMPLETE') }), z.object({ action: z.literal('ARCHIVE') }),
]);
export const campaignSpendSchema = z.object({ channel: z.enum(MARKETING_CHANNELS), amount: z.number().min(-1_000_000_000).max(1_000_000_000).refine((n) => n !== 0, 'Enter an amount'), spentOn: z.iso.date(), reference: trimmed(3, 120) });
const nicheId = z.enum(NICHE_IDS);
const lines = (max: number, length: number) => z.array(trimmed(1, length)).max(max).default([]);
export const contentBriefSchema = z.object({
  objective: trimmed(0, 500).default(''), audience: trimmed(0, 500).default(''), cta: trimmed(0, 200).default(''), hashtags: z.array(z.string().trim().regex(/^[\p{L}\p{N}_]{2,50}$/u, 'Letters and numbers only, without #')).max(30).default([]),
  visual: trimmed(0, 2000).default(''), script: lines(30, 1000), assetsNeeded: lines(20, 300), altText: trimmed(0, 500).default(''), measurement: trimmed(0, 500).default(''),
  sources: z.array(z.object({ title: trimmed(2, 200), url: z.url({ protocol: /^https?$/ }).max(500).nullable().default(null), checkedOn: z.iso.date() })).max(20).default([]),
});
export const postInputSchema = z.object({
  campaignId: id.nullable().default(null), platform: z.enum(SOCIAL_PLATFORMS), title: trimmed(3, 140), text: trimmed(1, 5000), linkPath: sitePath.nullable().default(null),
  scheduledFor: z.iso.datetime({ offset: true }), assigneeUid: id.optional(),
  assetIds: z.array(id).max(10).default([]), variantOf: id.nullable().default(null), publishMode: z.enum(['MANUAL', 'AUTOMATIC']).default('MANUAL'),
  // Left out: keep what the post already has.
  niche: nicheId.nullable().optional(), format: z.enum(CONTENT_FORMATS).optional(), brief: contentBriefSchema.nullable().optional(), propertyId: id.nullable().optional(), dependsOnId: id.nullable().optional(),
}).refine((v) => v.text.length <= PLATFORM_TEXT_LIMITS[v.platform], { message: 'This text is too long for the chosen platform', path: ['text'] });
export const postActionSchema = z.discriminatedUnion('action', [
  ...reviewActionSchema.options, z.object({ action: z.literal('MARK_PUBLISHED'), url: z.url().max(500) }), z.object({ action: z.literal('MARK_FAILED'), note: trimmed(3, 1000) }), z.object({ action: z.literal('RETRY') }), z.object({ action: z.literal('CANCEL') }),
  z.object({ action: z.literal('RESCHEDULE'), scheduledFor: z.iso.datetime({ offset: true }) }), z.object({ action: z.literal('ARCHIVE') }),
]);
export const postRepeatSchema = z.object({ every: z.enum(['WEEK', 'TWO_WEEKS', 'FOUR_WEEKS']), times: z.number().int().min(1).max(12) });
export const pipelineActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('FINISH'), stage: z.enum(PIPELINE_STAGES), record: trimmed(10, 5000) }),
  z.object({ action: z.literal('SEND_BACK'), stage: z.enum(PIPELINE_STAGES), toStage: z.enum(PIPELINE_STAGES), record: trimmed(5, 2000) }),
]);
export const marketingTaskInputSchema = z.object({
  title: trimmed(3, 200), notes: trimmed(1, 4000).nullable().default(null), campaignId: id.nullable().default(null), responsibility: z.enum(MARKETING_RESPONSIBILITY_KEYS).nullable().default(null),
  assigneeUid: id.nullable().default(null), priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'), dueAt: z.iso.datetime({ offset: true }),
  dependsOn: z.array(id).max(10).default([]), assetIds: z.array(id).max(10).default([]), deliverable: trimmed(3, 500).nullable().default(null),
});
export const marketingTaskUpdateSchema = z.object({ status: z.enum(MARKETING_TASK_STATUSES), assigneeUid: id.nullable(), dueAt: z.iso.datetime({ offset: true }), dependsOn: z.array(id).max(10), assetIds: z.array(id).max(10) }).partial().refine((v) => Object.keys(v).length > 0, 'Nothing to change');
export const responsibilitySchema = z.object({ assigneeUids: z.array(id).max(10) });
export const automationPauseSchema = z.object({ paused: z.boolean(), reason: trimmed(3, 300).nullable().default(null) }).refine((v) => !v.paused || !!v.reason, { message: 'Say why automation is being paused', path: ['reason'] });
export const marketingEmailInputSchema = z.object({
  campaignId: id, subject: trimmed(5, 150), body: trimmed(20, 20_000),
  segment: z.object({ kind: z.enum(['ALL_OPTED_IN', 'SAVED_SEARCH']), listingType: z.enum(LISTING_TYPES).nullable().default(null), locationSlug: z.string().max(80).nullable().default(null) }),
});
export const marketingEmailActionSchema = z.discriminatedUnion('action', [...reviewActionSchema.options, z.object({ action: z.literal('SEND') }), z.object({ action: z.literal('CANCEL') })]);

// ---------------- Marketing: plan, niches, studio, assistant ----------------
export const planLoadSchema = z.object({ month: z.enum(['m1', 'm2', 'm3']), startsOn: z.iso.date().refine(isMonday, 'The plan starts on a Monday').optional() });
export const listingPostSchema = z.object({ propertyId: id, campaignId: id.nullable().default(null), platforms: z.array(z.enum(SOCIAL_PLATFORMS)).min(1, 'Choose at least one platform').max(7), scheduledFor: z.iso.datetime({ offset: true }), taskId: id.nullable().default(null) });
export const nicheUpdateSchema = z.object({ status: z.enum(NICHE_STATUSES), priority: z.enum(['PRIMARY', 'SECONDARY']).nullable() }).partial();
/** Staff may not label their own words as AI output. */
export const nicheStatementSchema = z.object({ id: id.optional(), field: z.enum(NICHE_FIELD_KEYS as [NicheField, ...NicheField[]]), text: trimmed(3, 600), kind: z.enum(['VERIFIED_FACT', 'USER_PROVIDED', 'HYPOTHESIS', 'MISSING']), evidenceIds: z.array(id).max(20).default([]) })
  .refine((v) => v.kind !== 'VERIFIED_FACT' || v.evidenceIds.length > 0, { message: 'A verified fact needs at least one piece of evidence', path: ['evidenceIds'] });
/** Our own figures are counted by the server and never typed in, so OWN_RECORDS is not accepted here. */
export const nicheEvidenceSchema = z.object({ source: z.enum(EVIDENCE_SOURCES).exclude(['OWN_RECORDS']), title: trimmed(3, 200), url: z.url({ protocol: /^https?$/ }).max(500).nullable().default(null), finding: trimmed(10, 2000), quality: z.enum(EVIDENCE_QUALITY), observedOn: z.iso.date() })
  .refine((v) => v.url || v.source === 'INTERVIEW', { message: 'Add a link to the source', path: ['url'] });
export const leadNicheSchema = z.object({ niche: nicheId.nullable() });
export const brandSchema = z.object({ voice: trimmed(10, 2000), messages: lines(20, 300), ctas: lines(20, 80), avoid: lines(40, 300), hashtags: contentBriefSchema.shape.hashtags, usageRules: lines(30, 300), logoAssetIds: z.array(id).max(10).default([]) });
export const assetRecordSchema = z.object({
  kind: z.enum(ASSET_KINDS), source: trimmed(3, 300), usageRights: trimmed(3, 500), usageEndsOn: z.iso.date().nullable().default(null), aiGenerated: z.boolean(), campaignId: id.nullable().default(null),
  platforms: z.array(z.enum(SOCIAL_PLATFORMS)).max(7).default([]), locationSlug: z.string().max(80).nullable().default(null), madeOn: z.iso.date().nullable().default(null), alt: trimmed(3, 300),
}).refine((v) => !(v.aiGenerated && (v.kind === 'PROPERTY_PHOTO' || v.kind === 'LOCATION_PHOTO')), { message: 'An AI-made image cannot be recorded as a photo of a real place', path: ['kind'] });
export const marketingCommentSchema = z.object({ subjectKind: z.enum(COMMENT_SUBJECTS), subjectId: id, body: trimmed(1, 2000) });
export const aiRequestSchema = z.object({
  /** Made by the client, so that a repeated click never pays twice. */
  requestId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/), task: z.enum(AI_TASK_KEYS), instructions: trimmed(0, 4000).default(''), niche: nicheId.nullable().default(null), campaignId: id.nullable().default(null), propertyId: id.nullable().default(null),
  platforms: z.array(z.enum(SOCIAL_PLATFORMS)).max(7).default([]),
}).refine((v) => v.task !== 'QUESTION' || v.instructions.length >= 5, { message: 'Type your question', path: ['instructions'] })
  .refine((v) => v.task !== 'PROPERTY_POST' || v.propertyId, { message: 'Choose a listing', path: ['propertyId'] })
  .refine((v) => v.task !== 'NICHE_RESEARCH' || v.niche, { message: 'Choose a niche', path: ['niche'] })
  .refine((v) => !['SOCIAL_POST', 'VIDEO_SCRIPT', 'PROPERTY_POST'].includes(v.task) || v.platforms.length > 0, { message: 'Choose at least one platform', path: ['platforms'] });
export const aiUseSchema = z.object({ kind: z.enum(['draft', 'action']), index: z.number().int().min(0).max(50), scheduledFor: z.iso.datetime({ offset: true }).optional() });
export const aiSettingsSchema = z.object({ enabled: z.boolean(), monthlyLimitUsd: z.number().min(0).max(5000), dailyRunsPerPerson: z.number().int().min(1).max(200), keepDays: z.number().int().min(7).max(365), dataTermsApproved: z.boolean().default(false) })
  .refine((v) => !v.enabled || v.monthlyLimitUsd > 0, { message: 'Set a monthly limit above zero before switching it on', path: ['monthlyLimitUsd'] })
  .refine((v) => !v.enabled || v.dataTermsApproved, { message: 'Approve the provider’s data terms before switching it on', path: ['dataTermsApproved'] });
/** What the assistant must return. Its answer is thrown away unless it fits. */
export const aiOutputSchema = z.object({
  summary: z.string().min(1).max(4000),
  statements: z.array(z.object({ kind: z.enum(STATEMENT_KINDS), text: z.string().min(1).max(1500), sourceIds: z.array(z.string().max(120)).max(10) })).max(60),
  drafts: z.array(z.object({ platform: z.enum([...SOCIAL_PLATFORMS, 'EMAIL']), title: z.string().min(3).max(140), text: z.string().min(1).max(20_000), cta: z.string().max(200), hashtags: z.array(z.string().max(51)).max(30), visual: z.string().max(2000), script: z.array(z.string().max(1000)).max(30), altText: z.string().max(500) })).max(8),
  actions: z.array(z.discriminatedUnion('type', [
    z.object({ type: z.literal('CREATE_TASK'), title: z.string().min(3).max(200), notes: z.string().max(3000), responsibility: z.enum(MARKETING_RESPONSIBILITY_KEYS), dueInDays: z.number().int().min(0).max(90) }),
    z.object({ type: z.literal('SET_RULE'), ruleId: z.enum(DEFAULT_AUTOMATION_RULES.map((r) => r.id) as [string, ...string[]]), enabled: z.boolean(), reason: z.string().min(3).max(1000) }),
  ])).max(12),
});

export type AttributionInput = z.infer<typeof attributionSchema>;
export type ManualLeadBody = z.input<typeof manualLeadSchema>;
export type SavedSearchBody = z.input<typeof savedSearchSchema>;
export type TaskCreateBody = z.input<typeof taskInputSchema>;
