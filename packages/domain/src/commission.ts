import type { TransitionMap } from './state-machine';

export const COMMISSION_STATUSES = ['PENDING', 'APPROVED', 'PAID', 'VOID'] as const;
export type CommissionStatus = (typeof COMMISSION_STATUSES)[number];
export const COMMISSION_TRANSITIONS: TransitionMap<CommissionStatus> = { PENDING: ['APPROVED', 'VOID'], APPROVED: ['PAID', 'VOID'], PAID: [], VOID: [] };

/** A record of commission due on a completed deal. Recording it never moves money. */
export interface Commission {
  id: string; // one per lead: com_{leadId}
  leadId: string;
  propertyId: string;
  agentId: string;
  agencyId: string | null;
  campaignId: string | null;
  dealValueMinor: number;
  rateBps: number;
  amountMinor: number;
  referralFeeMinor: number;
  status: CommissionStatus;
  /** Receipt or bank reference, required when marking PAID. */
  paymentReference: string | null;
  note: string | null;
  createdBy: string;
  approvedBy: string | null;
  createdAt: string;
  updatedAt: string;
}
export const commissionAmount = (dealValueMinor: number, rateBps: number) => Math.round((dealValueMinor * rateBps) / 10_000);
