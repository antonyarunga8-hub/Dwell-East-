import type { TransitionMap } from './state-machine';
import type { ListingType, PropertyType } from './property';

/**
 * Property sourcing: how a home gets from "someone told us about it" to an approved listing draft. The pipeline records
 * who sourced, verified, approved and converted each opportunity. A PASSED check means Dwell East staff recorded the
 * evidence they saw; it is NOT a legal title guarantee and must never be presented as one.
 */
export const SOURCING_STAGES = ['NEW', 'CONTACTED', 'VERIFICATION', 'NEGOTIATION', 'PENDING_APPROVAL', 'APPROVED', 'CONVERTED', 'REJECTED', 'LOST'] as const;
export type SourcingStage = (typeof SOURCING_STAGES)[number];

export const SOURCING_TRANSITIONS: TransitionMap<SourcingStage> = {
  NEW: ['CONTACTED', 'LOST'],
  CONTACTED: ['VERIFICATION', 'LOST'],
  VERIFICATION: ['NEGOTIATION', 'LOST'],
  NEGOTIATION: ['VERIFICATION', 'PENDING_APPROVAL', 'LOST'],
  PENDING_APPROVAL: ['APPROVED', 'REJECTED', 'NEGOTIATION'], // NEGOTIATION = returned for more work
  APPROVED: ['CONVERTED', 'LOST'],
  CONVERTED: [],
  REJECTED: ['CONTACTED'],
  LOST: ['CONTACTED'],
};
export const OPEN_SOURCING_STAGES: readonly SourcingStage[] = ['NEW', 'CONTACTED', 'VERIFICATION', 'NEGOTIATION', 'PENDING_APPROVAL', 'APPROVED'];

export const SOURCING_CHANNELS = ['OWNER_WEBSITE', 'DIRECT_OWNER', 'AGENT_REFERRAL', 'PARTNER_REFERRAL', 'FIELD_SCOUTING', 'PHONE', 'OTHER'] as const;
export type SourcingChannel = (typeof SOURCING_CHANNELS)[number];

export const SOURCING_CONTACT_ROLES = ['OWNER', 'LANDLORD', 'AUTHORISED_REPRESENTATIVE', 'CARETAKER'] as const;
export type SourcingContactRole = (typeof SOURCING_CONTACT_ROLES)[number];

export const SOURCING_LOST_REASONS = ['OWNER_DECLINED', 'UNREACHABLE', 'ALREADY_LISTED', 'TERMS_NOT_AGREED', 'FAILED_VERIFICATION', 'DUPLICATE', 'OTHER'] as const;
export type SourcingLostReason = (typeof SOURCING_LOST_REASONS)[number];

export const SOURCING_CHECKS = ['CONTACT_IDENTITY', 'OWNERSHIP_EVIDENCE', 'MANDATE', 'LOCATION_VISIT'] as const;
export type SourcingCheckType = (typeof SOURCING_CHECKS)[number];
export const SOURCING_CHECK_LABELS: Record<SourcingCheckType, string> = {
  CONTACT_IDENTITY: 'Contact identity checked',
  OWNERSHIP_EVIDENCE: 'Ownership evidence reviewed',
  MANDATE: 'Written mandate to list',
  LOCATION_VISIT: 'Property visited',
};
export interface SourcingCheck { status: 'PENDING' | 'PASSED' | 'FAILED'; note: string | null; reviewerUid: string | null; at: string | null }

export const SOURCING_DOCUMENT_KINDS = ['IDENTITY', 'OWNERSHIP', 'MANDATE', 'SITE_PHOTO', 'OTHER'] as const;
export type SourcingDocumentKind = (typeof SOURCING_DOCUMENT_KINDS)[number];
export interface SourcingDocument { id: string; kind: SourcingDocumentKind; name: string; storagePath: string; mimeType: string; bytes: number; uploadedBy: string; at: string }

export interface SourcingTerms {
  /** Commission in basis points of the rent/price (e.g. 500 = 5%), or a fixed amount. */
  commissionBps: number | null;
  commissionFixedMinor: number | null;
  referralFeeMinor: number | null;
  note: string | null;
  recordedBy: string;
  at: string;
}

export interface SourcingOpportunity {
  id: string;
  stage: SourcingStage;
  stageEnteredAt: string;
  channel: SourcingChannel;
  /** Campaign code when the owner arrived through a tracked campaign. */
  campaign: string | null;
  campaignId: string | null;
  referrer: { name: string; phone: string | null; agentId: string | null } | null;
  contact: { name: string; phone: string | null; email: string | null; role: SourcingContactRole; consentToContact: boolean };
  listingType: ListingType;
  propertyType: PropertyType;
  locationId: string;
  locationLabel: string;
  estate: string | null;
  unit: string | null;
  bedrooms: number;
  bathrooms: number;
  askingPriceMinor: number | null;
  notes: string | null;
  dedupKeys: string[];
  possibleDuplicates: { kind: 'opportunity' | 'property'; id: string; reason: string }[];
  /** Why flagged duplicates are not duplicates. Required before approval when any are flagged. */
  duplicateResolution: { note: string; actorUid: string; at: string } | null;
  checks: Record<SourcingCheckType, SourcingCheck>;
  documents: SourcingDocument[];
  terms: SourcingTerms | null;
  assigneeUid: string | null;
  nextFollowUpAt: string | null;
  followUpNote: string | null;
  followUpNotifiedAt: string | null;
  lostReason: SourcingLostReason | null;
  decisionNote: string | null;
  // Accountability trail (also in the audit log).
  sourcedBy: string;
  submittedBy: string | null;
  verifiedBy: string[];
  decidedBy: string | null;
  convertedBy: string | null;
  propertyId: string | null;
  createdAt: string;
  updatedAt: string;
}

export const SOURCING_ACTIVITY_TYPES = ['NOTE', 'CALL', 'SITE_VISIT', 'NEGOTIATION', 'STAGE_CHANGE', 'ASSIGNMENT', 'CHECK', 'DOCUMENT', 'FOLLOW_UP'] as const;
export type SourcingActivityType = (typeof SOURCING_ACTIVITY_TYPES)[number];
export interface SourcingActivity { id: string; opportunityId: string; type: SourcingActivityType; summary: string; body: string | null; offerMinor: number | null; actorUid: string; at: string }

export function emptySourcingChecks(): Record<SourcingCheckType, SourcingCheck> {
  return Object.fromEntries(SOURCING_CHECKS.map((c) => [c, { status: 'PENDING', note: null, reviewerUid: null, at: null }])) as Record<SourcingCheckType, SourcingCheck>;
}

const norm = (s: string | null | undefined) => (s ?? '').toLowerCase().replace(/\b(apartments?|apts?|estate|court|the)\b/g, '').replace(/[^a-z0-9]+/g, '');

/** Keys that identify the same physical home or the same owner contact. */
export function sourcingDedupKeys(i: { phone?: string | null; email?: string | null; locationId: string; estate?: string | null; unit?: string | null; bedrooms: number; propertyType: PropertyType }): string[] {
  const keys: string[] = [];
  if (i.phone) keys.push(`phone:${i.phone}`);
  if (i.email) keys.push(`email:${i.email.trim().toLowerCase()}`);
  const estate = norm(i.estate);
  if (estate) keys.push(`home:${i.locationId}:${estate}:${norm(i.unit) || `${i.propertyType}-${i.bedrooms}`}`);
  return keys;
}

/** What still blocks submission for approval. An empty list means the opportunity is ready. */
export function approvalBlockers(o: Pick<SourcingOpportunity, 'checks' | 'terms' | 'askingPriceMinor' | 'possibleDuplicates' | 'duplicateResolution'>): string[] {
  const out: string[] = SOURCING_CHECKS.filter((c) => o.checks[c].status !== 'PASSED').map((c) => `${SOURCING_CHECK_LABELS[c]}: not passed`);
  if (!o.askingPriceMinor) out.push('Asking price is missing');
  if (!o.terms) out.push('Commission terms are not recorded');
  if (o.possibleDuplicates.length && !o.duplicateResolution) out.push('Possible duplicates have not been reviewed');
  return out;
}
