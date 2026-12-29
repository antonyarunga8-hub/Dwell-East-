import type { TransitionMap } from './state-machine';

export const LEAD_STAGES = [
  'NEW', 'ASSIGNED', 'CONTACTED', 'QUALIFIED', 'VIEWING_REQUESTED', 'VIEWING_SCHEDULED', 'VIEWING_COMPLETED', 'NEGOTIATION', 'CONVERTED', 'LOST',
] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export const LEAD_SOURCES = ['WEB_ENQUIRY', 'MOBILE_ENQUIRY', 'VIEWING_REQUEST', 'WHATSAPP', 'PHONE', 'WALK_IN', 'REFERRAL', 'CAMPAIGN', 'MANUAL'] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const LOST_REASONS = ['NOT_RESPONSIVE', 'BUDGET_MISMATCH', 'CHOSE_ANOTHER_PROPERTY', 'PROPERTY_UNAVAILABLE', 'NOT_QUALIFIED', 'DUPLICATE', 'OTHER'] as const;
export type LostReason = (typeof LOST_REASONS)[number];

/**
 * Default lead pipeline. Forward progress may skip optional stages (e.g. a viewing requested directly from a listing),
 * and any open stage can move to LOST. CONVERTED and LOST are terminal except LOST → ASSIGNED (re-open) by managers.
 */
export const LEAD_TRANSITIONS: TransitionMap<LeadStage> = {
  NEW: ['ASSIGNED', 'LOST'],
  ASSIGNED: ['CONTACTED', 'VIEWING_REQUESTED', 'ASSIGNED', 'LOST'],
  CONTACTED: ['QUALIFIED', 'VIEWING_REQUESTED', 'LOST'],
  QUALIFIED: ['VIEWING_REQUESTED', 'VIEWING_SCHEDULED', 'NEGOTIATION', 'LOST'],
  VIEWING_REQUESTED: ['VIEWING_SCHEDULED', 'CONTACTED', 'LOST'],
  VIEWING_SCHEDULED: ['VIEWING_COMPLETED', 'VIEWING_REQUESTED', 'LOST'],
  VIEWING_COMPLETED: ['NEGOTIATION', 'VIEWING_REQUESTED', 'CONVERTED', 'LOST'],
  NEGOTIATION: ['CONVERTED', 'LOST'],
  CONVERTED: [],
  LOST: ['ASSIGNED'],
};

export const OPEN_LEAD_STAGES: readonly LeadStage[] = LEAD_STAGES.filter((s) => s !== 'CONVERTED' && s !== 'LOST');

/** Stages that show the lead was genuinely qualified (a viewing or negotiation implies it). */
export const QUALIFIED_STAGES: readonly LeadStage[] = ['QUALIFIED', 'VIEWING_SCHEDULED', 'VIEWING_COMPLETED', 'NEGOTIATION', 'CONVERTED'];

/** Stage changes that require extra data. */
export function requiredFieldsForStage(to: LeadStage): ('lostReason' | 'assignedAgentId')[] {
  if (to === 'LOST') return ['lostReason'];
  if (to === 'ASSIGNED') return ['assignedAgentId'];
  return [];
}

/** Deduplication key: same contact enquiring within the open-lead window updates the existing lead instead of creating another. */
export function leadDedupKey(contact: { email?: string | null; phone?: string | null }): string | null {
  if (contact.phone) return `phone:${contact.phone}`;
  if (contact.email) return `email:${contact.email.trim().toLowerCase()}`;
  return null;
}

// ---------- Lead scoring (configurable, documented rules) ----------

export interface LeadScoringInput {
  hasPhone: boolean;
  hasEmail: boolean;
  emailVerified: boolean;
  messageLength: number;
  requestedViewing: boolean;
  enquiryCount: number;
  budgetWithinListingRange: boolean | null;
  source: LeadSource;
}

export interface LeadScoringRule {
  id: string;
  description: string;
  points: number;
  applies: (i: LeadScoringInput) => boolean;
}

export const DEFAULT_LEAD_SCORING_RULES: LeadScoringRule[] = [
  { id: 'has_phone', description: 'Provided a reachable phone number', points: 15, applies: (i) => i.hasPhone },
  { id: 'has_email', description: 'Provided an email address', points: 5, applies: (i) => i.hasEmail },
  { id: 'verified_account', description: 'Enquired from a verified account', points: 10, applies: (i) => i.emailVerified },
  { id: 'detailed_message', description: 'Wrote a detailed message (80+ characters)', points: 10, applies: (i) => i.messageLength >= 80 },
  { id: 'requested_viewing', description: 'Requested a viewing', points: 25, applies: (i) => i.requestedViewing },
  { id: 'repeat_interest', description: 'Has enquired more than once', points: 10, applies: (i) => i.enquiryCount > 1 },
  { id: 'budget_match', description: 'Stated budget fits the listing price', points: 15, applies: (i) => i.budgetWithinListingRange === true },
  { id: 'referral', description: 'Came from a referral', points: 10, applies: (i) => i.source === 'REFERRAL' },
];

export function scoreLead(input: LeadScoringInput, rules: LeadScoringRule[] = DEFAULT_LEAD_SCORING_RULES) {
  const matched = rules.filter((r) => r.applies(input));
  const score = Math.min(100, matched.reduce((sum, r) => sum + r.points, 0));
  const band = score >= 60 ? 'HOT' : score >= 30 ? 'WARM' : 'COLD';
  return { score, band: band as 'HOT' | 'WARM' | 'COLD', matchedRuleIds: matched.map((r) => r.id) };
}
