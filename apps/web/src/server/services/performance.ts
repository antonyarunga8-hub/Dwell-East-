import {
  COMMISSION_TRANSITIONS, DomainError, QUALIFIED_STAGES, assertTransition, commissionAmount, type Actor, type Agent, type Commission, type Lead, type Viewing,
} from '@dwell-east/domain';
import { canManageCommission, canReadLead, hasPermission } from '@dwell-east/permissions';
import type { commissionActionSchema, z } from '@dwell-east/validation';
import { toMinorUnits } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Where } from '../store/types';
import { auditEntry, auditTx } from './audit';

const C = COLLECTIONS.commissions;

/** Record the commission due on a converted lead. One per lead; it is a record, never a payment. */
export async function createCommission(ctx: ServiceContext, actor: Actor, input: { leadId: string; dealValue: number; ratePercent: number; referralFee: number; note?: string }) {
  return ctx.store.transaction(async (tx) => {
    const lead = await tx.get<Lead>(COLLECTIONS.leads, input.leadId);
    if (!lead || !canReadLead(actor, lead)) throw new DomainError('NOT_FOUND', 'Lead not found');
    if (!canManageCommission(actor, lead.agencyId)) throw new DomainError('FORBIDDEN', 'Only an agency or platform manager can record commission');
    if (lead.stage !== 'CONVERTED' || !lead.primaryPropertyId || !lead.assignedAgentId) throw new DomainError('VALIDATION_FAILED', 'Commission can be recorded once the lead is converted on a listing');
    const existing = await tx.get<Commission>(C, `com_${lead.id}`);
    if (existing && existing.status !== 'VOID') throw new DomainError('CONFLICT', 'Commission is already recorded for this lead');
    const now = ctx.now().toISOString();
    const dealValueMinor = toMinorUnits(input.dealValue);
    const rateBps = Math.round(input.ratePercent * 100);
    const row: Commission = {
      id: `com_${lead.id}`, leadId: lead.id, propertyId: lead.primaryPropertyId, agentId: lead.assignedAgentId, agencyId: lead.agencyId, campaignId: lead.campaignId ?? null, dealValueMinor, rateBps,
      amountMinor: commissionAmount(dealValueMinor, rateBps), referralFeeMinor: toMinorUnits(input.referralFee), status: 'PENDING', paymentReference: null, note: input.note || null, createdBy: actor.uid, approvedBy: null, createdAt: now, updatedAt: now,
    };
    tx.set(C, row.id, row); // replaces only a voided record, which stays in the audit log
    auditTx(tx, auditEntry(ctx, actor, 'commission.created', { kind: 'commission', id: row.id }, { before: existing, after: row, agencyId: row.agencyId }));
    return row;
  });
}

export async function actOnCommission(ctx: ServiceContext, actor: Actor, id: string, input: z.infer<typeof commissionActionSchema>) {
  return ctx.store.transaction(async (tx) => {
    const c = await tx.get<Commission>(C, id);
    if (!c || !canManageCommission(actor, c.agencyId)) throw new DomainError('NOT_FOUND', 'Commission not found');
    const to = ({ APPROVE: 'APPROVED', MARK_PAID: 'PAID', VOID: 'VOID' } as const)[input.action];
    assertTransition('Commission', COMMISSION_TRANSITIONS, c.status, to);
    if (input.action === 'APPROVE' && c.createdBy === actor.uid && !hasPermission(actor, 'settings:manage')) throw new DomainError('FORBIDDEN', 'Someone other than the person who recorded it must approve this commission');
    const next: Commission = { ...c, status: to, updatedAt: ctx.now().toISOString(), approvedBy: input.action === 'APPROVE' ? actor.uid : c.approvedBy, paymentReference: input.action === 'MARK_PAID' ? input.paymentReference : c.paymentReference, note: input.action === 'VOID' ? input.note : c.note };
    tx.set(C, id, next);
    auditTx(tx, auditEntry(ctx, actor, `commission.${input.action.toLowerCase()}`, { kind: 'commission', id }, { before: { status: c.status }, after: { status: to, paymentReference: next.paymentReference }, agencyId: c.agencyId }));
    return next;
  });
}

/** Managers see their agency (platform: everything); agents see their own. */
function scope(actor: Actor, field: 'agentId' | 'assignedAgentId'): Where[] {
  if (hasPermission(actor, 'commission:manage:any')) return [];
  if (hasPermission(actor, 'commission:manage:agency') && actor.agencyId) return [['agencyId', '==', actor.agencyId]];
  if (!hasPermission(actor, 'commission:read:own') || !actor.agentId) throw new DomainError('FORBIDDEN', 'Not allowed');
  return [[field, '==', actor.agentId]];
}

export async function listCommissions(ctx: ServiceContext, actor: Actor) {
  return ctx.store.query<Commission>(C, { where: scope(actor, 'agentId'), orderBy: [['createdAt', 'desc']], limit: 500 });
}

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Results for leads created in the period. Rates are null, not zero, when there is nothing to divide by. */
export async function agentPerformance(ctx: ServiceContext, actor: Actor, q: { from: string; to: string }) {
  const from = new Date(`${q.from}T00:00:00+03:00`).toISOString();
  const to = new Date(new Date(`${q.to}T00:00:00+03:00`).getTime() + 86400_000).toISOString();
  if (from >= to) throw new DomainError('VALIDATION_FAILED', 'Choose a valid period');
  const LIMIT = 5000;
  const [leads, viewings, commissions] = await Promise.all([
    ctx.store.query<Lead>(COLLECTIONS.leads, { where: [...scope(actor, 'assignedAgentId'), ['createdAt', '>=', from], ['createdAt', '<', to]], orderBy: [['createdAt', 'desc']], limit: LIMIT }),
    ctx.store.query<Viewing>(COLLECTIONS.viewings, { where: [...scope(actor, 'agentId'), ['startsAt', '>=', from], ['startsAt', '<', to]], orderBy: [['startsAt', 'desc']], limit: LIMIT }),
    ctx.store.query<Commission>(C, { where: [...scope(actor, 'agentId'), ['createdAt', '>=', from], ['createdAt', '<', to]], orderBy: [['createdAt', 'desc']], limit: LIMIT }),
  ]);
  const ids = [...new Set([...leads.map((l) => l.assignedAgentId), ...viewings.map((v) => v.agentId), ...commissions.map((c) => c.agentId)].filter((x): x is string => !!x))];
  const agents = new Map((await ctx.store.getMany<Agent>(COLLECTIONS.agents, ids)).map((a) => [a.id, a.displayName]));
  const rows = ids.map((agentId) => {
    const mine = leads.filter((l) => l.assignedAgentId === agentId);
    const closed = mine.filter((l) => l.stage === 'CONVERTED' || l.stage === 'LOST');
    const converted = closed.filter((l) => l.stage === 'CONVERTED').length;
    const visits = viewings.filter((v) => v.agentId === agentId);
    const earned = commissions.filter((c) => c.agentId === agentId && (c.status === 'APPROVED' || c.status === 'PAID'));
    return {
      agentId, name: agents.get(agentId) ?? 'Former agent', leads: mine.length, contacted: mine.filter((l) => l.firstContactAt).length,
      medianFirstResponseMinutes: median(mine.filter((l) => l.firstContactAt).map((l) => Math.round((new Date(l.firstContactAt!).getTime() - new Date(l.createdAt).getTime()) / 60_000))),
      qualified: mine.filter((l) => (l.reachedStages ?? [l.stage]).some((s) => QUALIFIED_STAGES.includes(s))).length,
      viewingsCompleted: visits.filter((v) => v.status === 'COMPLETED').length, noShows: visits.filter((v) => v.status === 'NO_SHOW').length,
      converted, lost: closed.length - converted, conversionRate: closed.length ? converted / closed.length : null,
      commissionApprovedMinor: earned.reduce((s, c) => s + c.amountMinor, 0), commissionPaidMinor: earned.filter((c) => c.status === 'PAID').reduce((s, c) => s + c.amountMinor, 0),
    };
  }).sort((a, b) => b.converted - a.converted || b.leads - a.leads);
  return { from: q.from, to: q.to, rows, unassignedLeads: leads.filter((l) => !l.assignedAgentId).length, truncated: [leads, viewings, commissions].some((r) => r.length === LIMIT) };
}
