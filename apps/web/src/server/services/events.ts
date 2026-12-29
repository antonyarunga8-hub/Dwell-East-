import { newId } from '@dwell-east/utilities';
import type { DomainEvent, DomainEventType } from '@dwell-east/domain';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Tx } from '../store/types';
import { automationPause, runAutomationForEvent } from './automation';

export function makeEvent<T extends Record<string, unknown>>(ctx: ServiceContext, type: DomainEventType, actorUid: string, subject: { kind: string; id: string }, data: T): DomainEvent<T> {
  return { id: newId('evt'), type, occurredAt: ctx.now().toISOString(), actorUid, subject, data };
}

/** Persist the event in the same transaction as the state change (transactional outbox). */
export function recordEventTx(tx: Tx, event: DomainEvent) {
  tx.create(COLLECTIONS.domainEvents, event.id, { ...event, dispatched: false });
}

/**
 * Dispatch after commit. Automation executions are idempotent per (rule, event, action), so a retry from the outbox sweep
 * (`/api/cron/outbox`) never repeats a side effect that already succeeded.
 */
export async function dispatchEvents(ctx: ServiceContext, events: DomainEvent[]) {
  // While paused, events stay in the outbox and run after someone resumes.
  if (!events.length || (await automationPause(ctx))?.paused) return;
  for (const e of events) {
    try {
      await runAutomationForEvent(ctx, e);
      await ctx.store.update(COLLECTIONS.domainEvents, e.id, { dispatched: true });
    } catch (err) {
      console.error('[events] dispatch failed; outbox sweep will retry', e.type, e.id, err);
    }
  }
}

/** Outbox sweep: re-dispatch events whose dispatch did not complete (crash, deploy, provider outage). */
export async function sweepOutbox(ctx: ServiceContext, limit = 100) {
  const pending = await ctx.store.query<DomainEvent & { dispatched: boolean }>(COLLECTIONS.domainEvents, { where: [['dispatched', '==', false]], orderBy: [['occurredAt', 'asc']], limit });
  if ((await automationPause(ctx))?.paused) return 0;
  await dispatchEvents(ctx, pending);
  return pending.length;
}
