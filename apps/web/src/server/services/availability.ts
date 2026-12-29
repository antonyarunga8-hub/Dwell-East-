import { DomainError, SLOT_HOLDING_STATUSES, VIEWING_SLOT_MINUTES, viewingSlotOptions, type Actor, type Agent, type AgentTimeOff, type Property, type Viewing } from '@dwell-east/domain';
import { canManageViewing } from '@dwell-east/permissions';
import { addMinutes, newId, overlaps } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';
import { auditEntry, auditTx } from './audit';

export async function timeOffBetween(ctx: ServiceContext, agentId: string, fromIso: string, toIso: string) {
  const rows = await ctx.store.query<AgentTimeOff>(COLLECTIONS.agentTimeOff, { where: [['agentId', '==', agentId], ['endsAt', '>', new Date(fromIso).toISOString()]], limit: 200 });
  return rows.filter((t) => new Date(t.startsAt) < new Date(toIso));
}
export const onTimeOff = (rows: AgentTimeOff[], startsAt: string, endsAt: string) => rows.some((t) => overlaps(t.startsAt, t.endsAt, startsAt, endsAt));

/** Start times a customer can really book for a listing on one Nairobi date. Says nothing about why a time is taken. */
export async function availableSlots(ctx: ServiceContext, propertyId: string, date: string): Promise<string[]> {
  const property = await ctx.store.get<Property>(COLLECTIONS.properties, propertyId);
  if (!property || property.status !== 'AVAILABLE') throw new DomainError('NOT_FOUND', 'This property is not available for viewings');
  const from = new Date(`${date}T00:00:00+03:00`).toISOString();
  const to = new Date(new Date(from).getTime() + 86400_000).toISOString();
  const [viewings, off] = await Promise.all([
    ctx.store.query<Viewing>(COLLECTIONS.viewings, { where: [['agentId', '==', property.agentId], ['startsAt', '>=', from], ['startsAt', '<', to]], limit: 200 }),
    timeOffBetween(ctx, property.agentId, from, to),
  ]);
  const busy = viewings.filter((v) => SLOT_HOLDING_STATUSES.includes(v.status));
  return viewingSlotOptions(date, ctx.now()).filter((s) => {
    const end = addMinutes(s, VIEWING_SLOT_MINUTES);
    return !busy.some((v) => overlaps(v.startsAt, v.endsAt, s, end)) && !onTimeOff(off, s, end);
  });
}

function ownAgentId(actor: Actor): string {
  if (!actor.agentId) throw new DomainError('FORBIDDEN', 'Create your agent profile first');
  return actor.agentId;
}

export async function listTimeOff(ctx: ServiceContext, actor: Actor) {
  return ctx.store.query<AgentTimeOff>(COLLECTIONS.agentTimeOff, { where: [['agentId', '==', ownAgentId(actor)], ['endsAt', '>', ctx.now().toISOString()]], orderBy: [['endsAt', 'asc']], limit: 100 });
}

/** Existing bookings are kept: the agent is told which ones to move, because the customers are expecting them. */
export async function addTimeOff(ctx: ServiceContext, actor: Actor, input: { startsAt: string; endsAt: string; reason?: string }) {
  const agent = await ctx.store.get<Agent>(COLLECTIONS.agents, ownAgentId(actor));
  if (!agent) throw new DomainError('NOT_FOUND', 'Agent not found');
  if (new Date(input.endsAt) <= ctx.now()) throw new DomainError('VALIDATION_FAILED', 'Choose a period in the future');
  const row: AgentTimeOff = { id: newId('off'), agentId: agent.id, agencyId: agent.agencyId, startsAt: new Date(input.startsAt).toISOString(), endsAt: new Date(input.endsAt).toISOString(), reason: input.reason || null, createdBy: actor.uid, createdAt: ctx.now().toISOString() };
  await ctx.store.transaction(async (tx) => {
    tx.create(COLLECTIONS.agentTimeOff, row.id, row);
    auditTx(tx, auditEntry(ctx, actor, 'agent.time_off_added', { kind: 'agent', id: agent.id }, { after: { startsAt: row.startsAt, endsAt: row.endsAt }, agencyId: agent.agencyId }));
  });
  const viewings = await ctx.store.query<Viewing>(COLLECTIONS.viewings, { where: [['agentId', '==', agent.id], ['startsAt', '>=', ctx.now().toISOString()], ['startsAt', '<', row.endsAt]], limit: 200 });
  return { timeOff: row, affectedViewings: viewings.filter((v) => SLOT_HOLDING_STATUSES.includes(v.status) && v.endsAt > row.startsAt).length };
}

export async function removeTimeOff(ctx: ServiceContext, actor: Actor, id: string) {
  const row = await ctx.store.get<AgentTimeOff>(COLLECTIONS.agentTimeOff, id);
  if (!row || !canManageViewing(actor, row)) throw new DomainError('NOT_FOUND', 'Time off not found');
  await ctx.store.transaction(async (tx) => {
    tx.delete(COLLECTIONS.agentTimeOff, id);
    auditTx(tx, auditEntry(ctx, actor, 'agent.time_off_removed', { kind: 'agent', id: row.agentId }, { before: row, agencyId: row.agencyId }));
  });
  return { ok: true as const };
}
