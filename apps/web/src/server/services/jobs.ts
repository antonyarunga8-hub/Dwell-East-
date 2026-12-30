import { DomainError, isJobName, JOB_DEFINITIONS, JOB_NAMES, jobHealth, type Actor, type JobName, type JobRun, type JobState } from '@dwell-east/domain';
import { requirePermission } from '@dwell-east/permissions';
import { newId } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';
import { audit, auditEntry } from './audit';
import { publishScheduled } from './cms';
import { escalateOverdueLeads } from './crm';
import { dispatchEvents, makeEvent, recordEventTx, sweepOutbox } from './events';
import { completeEndedCampaigns, notifyDuePosts, sendMarketingEmails } from './marketing';
import { tidyAiRuns } from './marketing-ai';
import { sweepPendingPayments } from './payments';
import { sendSearchAlerts } from './saved-searches';
import { notifyDueFollowUps } from './sourcing';
import { sendViewingReminders } from './viewings';

type Handler = (ctx: ServiceContext) => Promise<number>;
const HANDLERS: Record<JobName, Handler> = {
  outbox: sweepOutbox, 'lead-escalation': escalateOverdueLeads, 'viewing-reminders': sendViewingReminders, 'payment-sweep': sweepPendingPayments, 'cms-scheduled': publishScheduled,
  'sourcing-follow-ups': notifyDueFollowUps, 'marketing-posts': notifyDuePosts, 'marketing-emails': sendMarketingEmails, 'marketing-campaigns': completeEndedCampaigns, 'search-alerts': sendSearchAlerts,
};
/** Longer than any request may take, so a lease left by a crash expires by itself. */
const LEASE_MS = 10 * 60_000;
const KEEP_MS = 30 * 86400_000;
const blank = (id: JobName, now: string): JobState => ({ id, firstSeenAt: now, leaseUntil: null, lastStartedAt: null, lastSuccessAt: null, lastFailureAt: null, lastError: null, lastProcessed: null, consecutiveFailures: 0, alertedAt: null });

/** Tell the admins once per incident. The next success clears it. */
async function alertOnce(ctx: ServiceContext, name: JobName, message: string) {
  const ev = makeEvent(ctx, 'job.failed', 'system', { kind: 'job', id: name }, { name: JOB_DEFINITIONS[name].name, message });
  const fresh = await ctx.store.transaction(async (tx) => {
    const s = await tx.get<JobState>(COLLECTIONS.jobStates, name);
    if (!s || s.alertedAt) return false;
    tx.update(COLLECTIONS.jobStates, name, { alertedAt: ctx.now().toISOString() });
    recordEventTx(tx, ev);
    return true;
  });
  if (fresh) await dispatchEvents(ctx, [ev]);
}

/** Run one job under a lease, so two schedulers (or a person and a scheduler) never run it at the same time. */
export async function runJob(ctx: ServiceContext, name: JobName, by: { trigger: JobRun['trigger']; startedBy: string } = { trigger: 'SCHEDULE', startedBy: 'scheduler' }, handler: Handler = HANDLERS[name]) {
  const started = ctx.now();
  const startedAt = started.toISOString();
  const lease = new Date(started.getTime() + LEASE_MS).toISOString();
  const claimed = await ctx.store.transaction(async (tx) => {
    const s = (await tx.get<JobState>(COLLECTIONS.jobStates, name)) ?? blank(name, startedAt);
    if (s.leaseUntil && s.leaseUntil > startedAt) return false;
    tx.set<JobState>(COLLECTIONS.jobStates, name, { ...s, leaseUntil: lease, lastStartedAt: startedAt });
    return true;
  });
  if (!claimed) return { job: name, skipped: true as const, ok: true, processed: 0, error: null };

  let processed = 0;
  let error: string | null = null;
  try { processed = await handler(ctx); } catch (e) {
    error = (e as Error).message.slice(0, 500);
    console.error('[jobs] failed', name, e);
  }
  const finishedAt = ctx.now().toISOString();
  await ctx.store.transaction(async (tx) => {
    const s = (await tx.get<JobState>(COLLECTIONS.jobStates, name)) ?? blank(name, startedAt);
    tx.set<JobState>(COLLECTIONS.jobStates, name, {
      ...s, ...(s.leaseUntil === lease ? { leaseUntil: null } : {}), lastProcessed: processed,
      ...(error ? { lastFailureAt: finishedAt, lastError: error, consecutiveFailures: s.consecutiveFailures + 1 } : { lastSuccessAt: finishedAt, consecutiveFailures: 0, alertedAt: null }),
    });
    if (error || processed || by.trigger === 'MANUAL') {
      const run: JobRun = { id: newId('job'), job: name, ...by, startedAt, finishedAt, ok: !error, processed, error };
      tx.create(COLLECTIONS.jobRuns, run.id, run);
    }
  });
  if (error) await alertOnce(ctx, name, `It failed: ${error}`);
  if (name === 'outbox') await watchJobs(ctx);
  return { job: name, skipped: false as const, ok: !error, processed, error };
}

/** The outbox job watches the rest. If every job stops, only an outside check of /api/health can tell. */
async function watchJobs(ctx: ServiceContext) {
  const now = ctx.now();
  const states = new Map((await ctx.store.query<JobState>(COLLECTIONS.jobStates, { limit: 50 })).map((s) => [s.id, s]));
  for (const name of JOB_NAMES) {
    if (name === 'outbox') continue;
    const s = states.get(name);
    if (!s) { await ctx.store.create(COLLECTIONS.jobStates, name, blank(name, now.toISOString())).catch((e) => { if (!(e instanceof DomainError && e.code === 'CONFLICT')) throw e; }); continue; }
    const quietSince = s.lastSuccessAt ?? s.firstSeenAt;
    if (!s.alertedAt && now.getTime() - new Date(quietSince).getTime() > JOB_DEFINITIONS[name].everyMinutes * 6 * 60_000) await alertOnce(ctx, name, 'It has not finished a run for over 30 minutes. Check the scheduler');
  }
  const old = await ctx.store.query<JobRun>(COLLECTIONS.jobRuns, { where: [['startedAt', '<', new Date(now.getTime() - KEEP_MS).toISOString()]], orderBy: [['startedAt', 'asc']], limit: 50 });
  for (const r of old) await ctx.store.delete(COLLECTIONS.jobRuns, r.id);
  await tidyAiRuns(ctx);
}

export async function jobsHealth(ctx: ServiceContext) {
  const states = new Map((await ctx.store.query<JobState>(COLLECTIONS.jobStates, { limit: 50 })).map((s) => [s.id, s]));
  return JOB_NAMES.map((id) => ({ id, ...JOB_DEFINITIONS[id], state: states.get(id) ?? null, health: jobHealth(id, states.get(id) ?? null, ctx.now()) }));
}

export async function jobsOverview(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'crm:configure');
  const [jobs, runs] = await Promise.all([jobsHealth(ctx), ctx.store.query<JobRun>(COLLECTIONS.jobRuns, { orderBy: [['startedAt', 'desc']], limit: 100 })]);
  return { jobs, runs, schedulerReady: !!ctx.env.CRON_SECRET };
}

export async function runJobByHand(ctx: ServiceContext, actor: Actor, name: string) {
  requirePermission(actor, 'crm:configure');
  if (!isJobName(name)) throw new DomainError('NOT_FOUND', 'Job not found');
  await audit(ctx, auditEntry(ctx, actor, 'job.run_by_hand', { kind: 'job', id: name }));
  const r = await runJob(ctx, name, { trigger: 'MANUAL', startedBy: actor.uid });
  if (r.skipped) throw new DomainError('CONFLICT', 'This job is already running');
  return r;
}
