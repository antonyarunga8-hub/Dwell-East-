import { DomainError, type Actor, type DomainEvent, type SavedSearch } from '@dwell-east/domain';
import { propertySearchSchema, type savedSearchSchema, type z } from '@dwell-east/validation';
import { newId } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';
import { dispatchEvents, makeEvent, recordEventTx } from './events';
import { searchProperties } from './search';

const C = COLLECTIONS.savedSearches;
const MAX_PER_USER = 20;
const DAY = 24 * 3600_000;

export async function listSavedSearches(ctx: ServiceContext, actor: Actor) {
  return ctx.store.query<SavedSearch>(C, { where: [['uid', '==', actor.uid]], orderBy: [['createdAt', 'desc']], limit: MAX_PER_USER });
}

export async function createSavedSearch(ctx: ServiceContext, actor: Actor, input: z.infer<typeof savedSearchSchema>) {
  // Paging is not part of what the customer is looking for.
  const { page: _p, pageSize: _s, sort: _o, ...rest } = input.query;
  const query = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined && v !== ''));
  if (!Object.keys(query).length) throw new DomainError('VALIDATION_FAILED', 'Choose a location or at least one filter before saving');
  const existing = await listSavedSearches(ctx, actor);
  if (existing.length >= MAX_PER_USER) throw new DomainError('CONFLICT', `You can save up to ${MAX_PER_USER} searches`);
  const key = (q: Record<string, unknown>) => JSON.stringify(Object.entries(q).sort(([a], [b]) => a.localeCompare(b)));
  if (existing.some((s) => key(s.query) === key(query))) throw new DomainError('CONFLICT', 'You already saved this search');
  const now = ctx.now().toISOString();
  const s: SavedSearch = { id: newId('srch'), uid: actor.uid, name: input.name, query, alertsEnabled: input.alertsEnabled, lastAlertAt: now, createdAt: now };
  await ctx.store.create(C, s.id, s);
  return s;
}

async function own(ctx: ServiceContext, actor: Actor, id: string) {
  const s = await ctx.store.get<SavedSearch>(C, id);
  if (!s || s.uid !== actor.uid) throw new DomainError('NOT_FOUND', 'Saved search not found');
  return s;
}

export async function updateSavedSearch(ctx: ServiceContext, actor: Actor, id: string, input: { alertsEnabled: boolean }) {
  const s = await own(ctx, actor, id);
  // Turning alerts back on starts from now, not from everything missed while they were off.
  const patch = { alertsEnabled: input.alertsEnabled, ...(input.alertsEnabled && !s.alertsEnabled ? { lastAlertAt: ctx.now().toISOString() } : {}) };
  await ctx.store.update(C, id, patch);
  return { ...s, ...patch };
}

export async function deleteSavedSearch(ctx: ServiceContext, actor: Actor, id: string) {
  await own(ctx, actor, id);
  await ctx.store.delete(C, id);
  return { ok: true as const };
}

/** Cron: at most one alert per saved search per day, and only when homes were actually published since the last check. */
export async function sendSearchAlerts(ctx: ServiceContext) {
  const now = ctx.now();
  const due = await ctx.store.query<SavedSearch>(C, { where: [['alertsEnabled', '==', true], ['lastAlertAt', '<=', new Date(now.getTime() - DAY).toISOString()]], orderBy: [['lastAlertAt', 'asc']], limit: 200 });
  const events: DomainEvent[] = [];
  for (const s of due) {
    const parsed = propertySearchSchema.safeParse({ ...s.query, sort: 'newest', page: 1, pageSize: 48 });
    if (!parsed.success) {
      await ctx.store.update(C, s.id, { alertsEnabled: false }); // filters no longer exist; stop rather than match everything
      continue;
    }
    const fresh = (await searchProperties(ctx, parsed.data)).items.filter((p) => p.publishedAt && p.publishedAt > s.lastAlertAt && p.publishedAt <= now.toISOString());
    const link = `/properties?${new URLSearchParams(Object.entries(s.query).map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : String(v)]))}`;
    await ctx.store.transaction(async (tx) => {
      const cur = await tx.get<SavedSearch>(C, s.id);
      if (!cur || !cur.alertsEnabled || cur.lastAlertAt !== s.lastAlertAt) return; // changed, or handled by another run
      tx.update(C, s.id, { lastAlertAt: now.toISOString() });
      if (!fresh.length) return;
      const ev = makeEvent(ctx, 'search.alert', 'system', { kind: 'saved_search', id: s.id }, { uid: s.uid, name: s.name, count: fresh.length, link });
      recordEventTx(tx, ev);
      events.push(ev);
    });
  }
  await dispatchEvents(ctx, events);
  return events.length;
}
