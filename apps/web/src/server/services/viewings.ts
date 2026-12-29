import {
  DomainError, VIEWING_TRANSITIONS, VIEWING_SLOT_MINUTES, assertTransition, validateViewingTime, SLOT_HOLDING_STATUSES,
  type Actor, type Lead, type Property, type Viewing, type DomainEvent, type Agent,
} from '@dwell-east/domain';
import { canManageViewing, isViewingCustomer } from '@dwell-east/permissions';
import { addMinutes, newId } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Tx } from '../store/types';
import { auditEntry, auditTx } from './audit';
import { dispatchEvents, makeEvent, recordEventTx } from './events';
import { moveStageTx, submitEnquiry } from './crm';
import { onTimeOff, timeOffBetween } from './availability';
import type { AttributionInput } from '@dwell-east/validation';

const BLOCK_MINUTES = 15;

/**
 * Double-booking protection: each viewing reserves one lock document per 15-minute block in `agent_slots`, created with
 * create-if-absent inside the booking transaction. Two concurrent bookings that overlap collide on at least one lock id,
 * so exactly one transaction commits. Locks are deleted when the viewing is cancelled/declined/rescheduled.
 */
export function slotLockIds(agentId: string, startsAt: string): string[] {
  const start = new Date(startsAt).getTime();
  const ids: string[] = [];
  for (let t = start; t < start + VIEWING_SLOT_MINUTES * 60_000; t += BLOCK_MINUTES * 60_000) {
    ids.push(`${agentId}_${new Date(t).toISOString().slice(0, 16).replace(/[-:]/g, '')}`);
  }
  return ids;
}

function assertAligned(startsAt: string) {
  const d = new Date(startsAt);
  if (d.getUTCMinutes() % BLOCK_MINUTES !== 0 || d.getUTCSeconds() !== 0) throw new DomainError('VALIDATION_FAILED', 'Choose a time on the quarter hour');
}

function lockSlotsTx(tx: Tx, viewing: Pick<Viewing, 'id' | 'agentId' | 'startsAt'>) {
  for (const id of slotLockIds(viewing.agentId, viewing.startsAt)) tx.create(COLLECTIONS.agentSlots, id, { id, agentId: viewing.agentId, viewingId: viewing.id });
}
function releaseSlotsTx(tx: Tx, viewing: Pick<Viewing, 'agentId' | 'startsAt'>) {
  for (const id of slotLockIds(viewing.agentId, viewing.startsAt)) tx.delete(COLLECTIONS.agentSlots, id);
}

export async function agentBusySlots(ctx: ServiceContext, agentId: string, fromIso: string, toIso: string) {
  const vs = await ctx.store.query<Viewing>(COLLECTIONS.viewings, { where: [['agentId', '==', agentId], ['startsAt', '>=', fromIso], ['startsAt', '<', toIso]], limit: 200 });
  return vs.filter((v) => SLOT_HOLDING_STATUSES.includes(v.status)).map((v) => ({ startsAt: v.startsAt, endsAt: v.endsAt }));
}

export async function requestViewing(ctx: ServiceContext, actor: Actor | null, input: { propertyId: string; startsAt: string; name: string; phone: string; email?: string; note?: string; attribution?: AttributionInput }) {
  const timeError = validateViewingTime(input.startsAt, ctx.now());
  if (timeError) throw new DomainError('VALIDATION_FAILED', timeError);
  assertAligned(input.startsAt);
  const property = await ctx.store.get<Property>(COLLECTIONS.properties, input.propertyId);
  if (!property || property.status !== 'AVAILABLE') throw new DomainError('NOT_FOUND', 'This property is not available for viewings');

  // Fast pre-check for a friendly error before creating the lead; the transaction below is the real guard.
  const pre = await ctx.store.getMany(COLLECTIONS.agentSlots, slotLockIds(property.agentId, input.startsAt));
  if (pre.length) throw new DomainError('CONFLICT', 'That time is no longer available. Please choose another slot.');

  const endsAt = addMinutes(input.startsAt, VIEWING_SLOT_MINUTES);
  if (onTimeOff(await timeOffBetween(ctx, property.agentId, input.startsAt, endsAt), input.startsAt, endsAt)) throw new DomainError('CONFLICT', 'The agent is not available then. Please choose another time.');

  const { leadId } = await submitEnquiry(ctx, actor, {
    propertyId: property.id, name: input.name, phone: input.phone, email: input.email, message: input.note?.trim() || `Viewing requested for ${new Date(input.startsAt).toUTCString()}`,
    consentToContact: true, source: 'WEB_ENQUIRY', requestedViewing: true, sourceOverride: 'VIEWING_REQUEST', attribution: input.attribution,
  });

  const events: DomainEvent[] = [];
  const viewing = await ctx.store.transaction(async (tx) => {
    const lead = (await tx.get<Lead>(COLLECTIONS.leads, leadId))!;
    const agentId = lead.assignedAgentId ?? property.agentId;
    const now = ctx.now().toISOString();
    const v: Viewing = {
      id: newId('vw'), propertyId: property.id, leadId, agentId, agencyId: property.agencyId, customerUid: actor?.uid ?? null, customerName: input.name,
      customerPhone: input.phone, customerEmail: input.email ?? null, startsAt: new Date(input.startsAt).toISOString(), endsAt: addMinutes(input.startsAt, VIEWING_SLOT_MINUTES),
      status: 'REQUESTED', outcome: null, outcomeNotes: null, createdAt: now, updatedAt: now,
    };
    lockSlotsTx(tx, v); // throws CONFLICT if any block is already held
    tx.create(COLLECTIONS.viewings, v.id, v);
    if (['ASSIGNED', 'CONTACTED', 'QUALIFIED', 'VIEWING_COMPLETED'].includes(lead.stage)) moveStageTx(tx, ctx, lead, 'VIEWING_REQUESTED', actor?.uid ?? 'anonymous', {}, events);
    const ev = makeEvent(ctx, 'viewing.requested', actor?.uid ?? 'anonymous', { kind: 'viewing', id: v.id }, { leadId, propertyId: property.id });
    recordEventTx(tx, ev);
    events.push(ev);
    const actId = newId('act');
    tx.create(COLLECTIONS.crmActivities, actId, { id: actId, leadId, type: 'VIEWING', summary: `Viewing requested for ${v.startsAt}`, body: null, actorUid: actor?.uid ?? 'anonymous', agencyId: v.agencyId, customerVisible: true, at: now });
    return v;
  });
  await dispatchEvents(ctx, events);
  return { viewing, leadId };
}

type ViewingAction =
  | { action: 'CONFIRM' }
  | { action: 'DECLINE'; reason: string }
  | { action: 'CANCEL'; reason: string }
  | { action: 'PROPOSE_RESCHEDULE'; startsAt: string }
  | { action: 'COMPLETE'; outcome: 'INTERESTED' | 'NOT_INTERESTED' | 'NEEDS_FOLLOW_UP'; notes?: string }
  | { action: 'NO_SHOW' };

export async function actOnViewing(ctx: ServiceContext, actor: Actor, id: string, input: ViewingAction) {
  if (input.action === 'PROPOSE_RESCHEDULE') {
    const err = validateViewingTime(input.startsAt, ctx.now());
    if (err) throw new DomainError('VALIDATION_FAILED', err);
    assertAligned(input.startsAt);
  }
  const events: DomainEvent[] = [];
  const result = await ctx.store.transaction(async (tx) => {
    const v = await tx.get<Viewing>(COLLECTIONS.viewings, id);
    if (!v) throw new DomainError('NOT_FOUND', 'Viewing not found');
    const isAgent = canManageViewing(actor, v);
    const isCustomer = isViewingCustomer(actor, v);
    // Customers may cancel, or accept a reschedule the agent proposed; everything else is agent-side.
    const customerAllowed = input.action === 'CANCEL' || (input.action === 'CONFIRM' && v.status === 'RESCHEDULE_PROPOSED');
    if (!isAgent && !(isCustomer && customerAllowed)) throw new DomainError(isCustomer ? 'FORBIDDEN' : 'NOT_FOUND', isCustomer ? 'Only the agent can do that' : 'Viewing not found');
    const lead = await tx.get<Lead>(COLLECTIONS.leads, v.leadId);
    const now = ctx.now().toISOString();
    const to = { CONFIRM: 'CONFIRMED', DECLINE: 'DECLINED', CANCEL: 'CANCELLED', PROPOSE_RESCHEDULE: 'RESCHEDULE_PROPOSED', COMPLETE: 'COMPLETED', NO_SHOW: 'NO_SHOW' } as const;
    const nextStatus = to[input.action];
    assertTransition('Viewing', VIEWING_TRANSITIONS, v.status, nextStatus);
    if ((input.action === 'COMPLETE' || input.action === 'NO_SHOW') && new Date(v.startsAt) > ctx.now()) throw new DomainError('VALIDATION_FAILED', 'A viewing can only be completed after it starts');

    let next: Viewing = { ...v, status: nextStatus, updatedAt: now };
    if (input.action === 'DECLINE' || input.action === 'CANCEL') releaseSlotsTx(tx, v);
    if (input.action === 'PROPOSE_RESCHEDULE') {
      releaseSlotsTx(tx, v);
      next = { ...next, startsAt: new Date(input.startsAt).toISOString(), endsAt: addMinutes(input.startsAt, VIEWING_SLOT_MINUTES) };
      lockSlotsTx(tx, next);
    }
    if (input.action === 'COMPLETE') next = { ...next, outcome: input.outcome, outcomeNotes: input.notes ?? null };
    tx.set(COLLECTIONS.viewings, id, next);

    if (lead) {
      if (input.action === 'CONFIRM' && ['VIEWING_REQUESTED', 'QUALIFIED'].includes(lead.stage)) moveStageTx(tx, ctx, lead, 'VIEWING_SCHEDULED', actor.uid, {}, events);
      if (input.action === 'COMPLETE' && lead.stage === 'VIEWING_SCHEDULED') moveStageTx(tx, ctx, lead, 'VIEWING_COMPLETED', actor.uid, { note: input.notes }, events);
    }
    const summary = { CONFIRM: 'Viewing confirmed', DECLINE: `Viewing declined: ${'reason' in input ? input.reason : ''}`, CANCEL: `Viewing cancelled: ${'reason' in input ? input.reason : ''}`, PROPOSE_RESCHEDULE: `New time proposed: ${next.startsAt}`, COMPLETE: `Viewing completed — ${'outcome' in input ? input.outcome : ''}`, NO_SHOW: 'Customer did not attend' }[input.action];
    const actId = newId('act');
    tx.create(COLLECTIONS.crmActivities, actId, { id: actId, leadId: v.leadId, type: 'VIEWING', summary, body: input.action === 'COMPLETE' ? (input.notes ?? null) : null, actorUid: actor.uid, agencyId: v.agencyId, customerVisible: input.action !== 'COMPLETE', at: now });
    auditTx(tx, auditEntry(ctx, actor, `viewing.${input.action.toLowerCase()}`, { kind: 'viewing', id }, { before: { status: v.status, startsAt: v.startsAt }, after: { status: next.status, startsAt: next.startsAt }, agencyId: v.agencyId }));
    const evType = input.action === 'CONFIRM' ? 'viewing.confirmed' : input.action === 'COMPLETE' ? 'viewing.completed' : input.action === 'CANCEL' || input.action === 'DECLINE' ? 'viewing.cancelled' : null;
    if (evType) {
      const ev = makeEvent(ctx, evType, actor.uid, { kind: 'viewing', id }, { leadId: v.leadId, propertyId: v.propertyId });
      recordEventTx(tx, ev);
      events.push(ev);
    }
    return next;
  });
  await dispatchEvents(ctx, events);
  return { viewing: result };
}

export async function agentViewings(ctx: ServiceContext, actor: Actor, scope: 'own' | 'agency', fromIso: string) {
  const where: [string, '==' | '>=', unknown][] = scope === 'agency' && actor.agencyId ? [['agencyId', '==', actor.agencyId]] : [['agentId', '==', actor.agentId ?? '__none__']];
  return ctx.store.query<Viewing>(COLLECTIONS.viewings, { where: [...where, ['startsAt', '>=', fromIso]], orderBy: [['startsAt', 'asc']], limit: 300 });
}

/** Cron: emit reminder events for confirmed viewings starting within 24h (once per viewing). */
export async function sendViewingReminders(ctx: ServiceContext) {
  const now = ctx.now();
  const soon = new Date(now.getTime() + 24 * 3600_000).toISOString();
  const due = await ctx.store.query<Viewing & { reminderSentAt?: string }>(COLLECTIONS.viewings, { where: [['status', '==', 'CONFIRMED'], ['startsAt', '>=', now.toISOString()], ['startsAt', '<=', soon]], limit: 500 });
  const events: DomainEvent[] = [];
  for (const v of due) {
    if (v.reminderSentAt) continue;
    await ctx.store.transaction(async (tx) => {
      const fresh = await tx.get<Viewing & { reminderSentAt?: string }>(COLLECTIONS.viewings, v.id);
      if (!fresh || fresh.reminderSentAt || fresh.status !== 'CONFIRMED') return;
      tx.update(COLLECTIONS.viewings, v.id, { reminderSentAt: now.toISOString() });
      const ev = makeEvent(ctx, 'viewing.reminder_due', 'system', { kind: 'viewing', id: v.id }, { leadId: v.leadId, propertyId: v.propertyId });
      recordEventTx(tx, ev);
      events.push(ev);
    });
  }
  await dispatchEvents(ctx, events);
  return events.length;
}

export type { Agent };
