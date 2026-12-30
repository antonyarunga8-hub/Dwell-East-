import {
  CONNECTION_IDS, DomainError, failureState, MARKETING_RESPONSIBILITIES, MARKETING_RESPONSIBILITY_KEYS, PIPELINE_STAGES, nextStage, stageBlocker,
  type Actor, type AuditLog, type Campaign, type CampaignReport, type CampaignSpend, type CampaignStageEntry, type CmsDocument, type CmsRevision, type ConnectionCheck, type ConnectionId,
  type ConnectionState, type DomainEvent, type CommentSubject, type MarketingComment, type MarketingEmail, type MarketingPost, type MarketingResponsibility, type MarketingTask, type PipelineEvidence, type ResponsibilityAssignment, type UserProfile,
} from '@dwell-east/domain';
import { hasPermission, requirePermission, ROLE_PERMISSIONS } from '@dwell-east/permissions';
import { newId } from '@dwell-east/utilities';
import type { marketingCommentSchema, marketingTaskInputSchema, marketingTaskUpdateSchema, pipelineActionSchema, z } from '@dwell-east/validation';
import type { ServiceContext } from '../context';
import { CONNECTION_GUIDE } from '../integrations/marketing';
import { COLLECTIONS } from '../store/types';
import { audit, auditEntry, auditTx } from './audit';
import { dispatchEvents, makeEvent, recordEventTx } from './events';

const need = <T>(v: T | null, what: string): T => { if (!v) throw new DomainError('NOT_FOUND', `${what} not found`); return v; };

export async function assertMarketer(ctx: ServiceContext, uid: string) {
  const u = await ctx.store.get<UserProfile>(COLLECTIONS.users, uid);
  if (!u || u.status !== 'ACTIVE' || !u.roles.some((r) => ROLE_PERMISSIONS[r].has('marketing:work'))) throw new DomainError('VALIDATION_FAILED', 'Choose an active member of the marketing team');
}

// ---------------- Responsibilities ----------------
/** Every responsibility, with the active staff who hold it. An empty list means nobody does. */
export async function listResponsibilities(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'marketing:work');
  const rows = new Map((await ctx.store.query<ResponsibilityAssignment>(COLLECTIONS.marketingResponsibilities, { limit: 50 })).map((r) => [r.id, r]));
  const users = await ctx.store.getMany<UserProfile>(COLLECTIONS.users, [...new Set([...rows.values()].flatMap((r) => r.assigneeUids))]);
  const active = new Map(users.filter((u) => u.status === 'ACTIVE').map((u) => [u.uid, u.displayName]));
  return MARKETING_RESPONSIBILITY_KEYS.map((id) => ({ id, ...MARKETING_RESPONSIBILITIES[id], people: (rows.get(id)?.assigneeUids ?? []).filter((u) => active.has(u)).map((uid) => ({ uid, name: active.get(uid)! })) }));
}

export async function assignResponsibility(ctx: ServiceContext, actor: Actor, id: string, assigneeUids: string[]) {
  requirePermission(actor, 'marketing:approve');
  if (!Object.hasOwn(MARKETING_RESPONSIBILITIES, id)) throw new DomainError('NOT_FOUND', 'Responsibility not found');
  const uids = [...new Set(assigneeUids)];
  for (const uid of uids) await assertMarketer(ctx, uid);
  await ctx.store.transaction(async (tx) => {
    const before = await tx.get<ResponsibilityAssignment>(COLLECTIONS.marketingResponsibilities, id);
    const next: ResponsibilityAssignment = { id: id as MarketingResponsibility, assigneeUids: uids, updatedBy: actor.uid, updatedAt: ctx.now().toISOString() };
    tx.set(COLLECTIONS.marketingResponsibilities, id, next);
    auditTx(tx, auditEntry(ctx, actor, 'marketing.responsibility_changed', { kind: 'marketing_responsibility', id }, { before: before?.assigneeUids ?? [], after: uids }));
  });
  return listResponsibilities(ctx, actor);
}

/** The first active holder, or null when nobody holds it. */
export async function holderOf(ctx: ServiceContext, id: MarketingResponsibility) {
  const r = await ctx.store.get<ResponsibilityAssignment>(COLLECTIONS.marketingResponsibilities, id);
  for (const uid of r?.assigneeUids ?? []) {
    const u = await ctx.store.get<UserProfile>(COLLECTIONS.users, uid);
    if (u?.status === 'ACTIVE' && u.roles.some((x) => ROLE_PERMISSIONS[x].has('marketing:work'))) return uid;
  }
  return null;
}

// ---------------- Tasks ----------------
async function assertLinks(ctx: ServiceContext, input: { dependsOn?: string[]; assetIds?: string[] }, id?: string) {
  if (input.dependsOn?.includes(id ?? '')) throw new DomainError('VALIDATION_FAILED', 'A task cannot wait for itself');
  for (const [collection, ids, what] of [[COLLECTIONS.marketingTasks, input.dependsOn, 'Task to wait for'], [COLLECTIONS.mediaAssets, input.assetIds, 'Attachment']] as const) {
    if (ids?.length && (await ctx.store.getMany(collection, ids)).length !== new Set(ids).size) throw new DomainError('NOT_FOUND', `${what} not found`);
  }
}
export async function createMarketingTask(ctx: ServiceContext, actor: Actor, input: z.infer<typeof marketingTaskInputSchema>, madeId?: string) {
  requirePermission(actor, 'marketing:work');
  if (input.campaignId) need(await ctx.store.get(COLLECTIONS.campaigns, input.campaignId), 'Campaign');
  if (input.assigneeUid) await assertMarketer(ctx, input.assigneeUid);
  await assertLinks(ctx, input);
  const existing = madeId ? await ctx.store.get<MarketingTask>(COLLECTIONS.marketingTasks, madeId) : null;
  if (existing) return existing;
  const now = ctx.now().toISOString();
  const task: MarketingTask = {
    id: madeId ?? newId('mtk'), ...input, dueAt: new Date(input.dueAt).toISOString(), assigneeUid: input.assigneeUid ?? (input.responsibility ? await holderOf(ctx, input.responsibility) : actor.uid),
    propertyId: null, status: 'OPEN', sourceKey: null, createdBy: actor.uid, completedAt: null, createdAt: now, updatedAt: now,
  };
  const events: DomainEvent[] = [];
  await ctx.store.transaction(async (tx) => {
    tx.create(COLLECTIONS.marketingTasks, task.id, task);
    if (task.assigneeUid && task.assigneeUid !== actor.uid) {
      const ev = makeEvent(ctx, 'marketing.task_assigned', actor.uid, { kind: 'marketing_task', id: task.id }, { uid: task.assigneeUid, name: task.title });
      recordEventTx(tx, ev);
      events.push(ev);
    }
    auditTx(tx, auditEntry(ctx, actor, 'marketing_task.created', { kind: 'marketing_task', id: task.id }, { after: task }));
  });
  await dispatchEvents(ctx, events);
  return task;
}

export async function updateMarketingTask(ctx: ServiceContext, actor: Actor, id: string, input: z.infer<typeof marketingTaskUpdateSchema>) {
  requirePermission(actor, 'marketing:work');
  if (input.assigneeUid) await assertMarketer(ctx, input.assigneeUid);
  await assertLinks(ctx, input, id);
  const events: DomainEvent[] = [];
  const result = await ctx.store.transaction(async (tx) => {
    const t = need(await tx.get<MarketingTask>(COLLECTIONS.marketingTasks, id), 'Task');
    const mine = t.assigneeUid === actor.uid || t.createdBy === actor.uid || t.assigneeUid === null;
    if (!mine && !hasPermission(actor, 'marketing:approve')) throw new DomainError('FORBIDDEN', 'Only the person responsible or a manager can change this task');
    const now = ctx.now().toISOString();
    const status = input.status ?? t.status;
    if (status === 'DONE' && t.status !== 'DONE') {
      const first = await Promise.all((input.dependsOn ?? t.dependsOn ?? []).map((x) => tx.get<MarketingTask>(COLLECTIONS.marketingTasks, x)));
      const waiting = first.find((x) => x && (x.status === 'OPEN' || x.status === 'IN_PROGRESS'));
      if (waiting) throw new DomainError('INVALID_TRANSITION', `Finish “${waiting.title}” first`);
    }
    const next: MarketingTask = { ...t, ...input, ...(input.dueAt ? { dueAt: new Date(input.dueAt).toISOString() } : {}), completedAt: status === 'DONE' ? (t.completedAt ?? now) : null, updatedAt: now };
    tx.set(COLLECTIONS.marketingTasks, id, next);
    if (next.assigneeUid && next.assigneeUid !== t.assigneeUid && next.assigneeUid !== actor.uid) {
      const ev = makeEvent(ctx, 'marketing.task_assigned', actor.uid, { kind: 'marketing_task', id }, { uid: next.assigneeUid, name: t.title });
      recordEventTx(tx, ev);
      events.push(ev);
    }
    auditTx(tx, auditEntry(ctx, actor, 'marketing_task.updated', { kind: 'marketing_task', id }, { before: { status: t.status, assigneeUid: t.assigneeUid, dueAt: t.dueAt }, after: { status, assigneeUid: next.assigneeUid, dueAt: next.dueAt } }));
    return next;
  });
  await dispatchEvents(ctx, events);
  return result;
}

export async function listMarketingTasks(ctx: ServiceContext, actor: Actor, open: boolean) {
  requirePermission(actor, 'marketing:work');
  return ctx.store.query<MarketingTask>(COLLECTIONS.marketingTasks, open
    ? { where: [['status', 'in', ['OPEN', 'IN_PROGRESS']]], orderBy: [['dueAt', 'asc']], limit: 300 }
    : { where: [['status', 'in', ['DONE', 'CANCELLED']]], orderBy: [['updatedAt', 'desc']], limit: 100 });
}

// ---------------- Comments ----------------
const SUBJECTS: Record<CommentSubject, string> = { marketing_post: COLLECTIONS.marketingPosts, marketing_task: COLLECTIONS.marketingTasks, campaign: COLLECTIONS.campaigns };
export async function addComment(ctx: ServiceContext, actor: Actor, input: z.infer<typeof marketingCommentSchema>) {
  requirePermission(actor, 'marketing:work');
  need(await ctx.store.get(SUBJECTS[input.subjectKind], input.subjectId), 'Item');
  const row: MarketingComment = { id: newId('cmt'), ...input, byUid: actor.uid, at: ctx.now().toISOString() };
  await ctx.store.create(COLLECTIONS.marketingComments, row.id, row);
  return listComments(ctx, actor, input);
}
export async function listComments(ctx: ServiceContext, actor: Actor, q: { subjectKind: CommentSubject; subjectId: string }) {
  requirePermission(actor, 'marketing:work');
  const rows = await ctx.store.query<MarketingComment>(COLLECTIONS.marketingComments, { where: [['subjectKind', '==', q.subjectKind], ['subjectId', '==', q.subjectId]], orderBy: [['at', 'asc']], limit: 200 });
  const names = new Map((await ctx.store.getMany<UserProfile>(COLLECTIONS.users, [...new Set(rows.map((r) => r.byUid))])).map((u) => [u.uid, u.displayName]));
  return rows.map((r) => ({ id: r.id, body: r.body, at: r.at, by: names.get(r.byUid) ?? 'Former user' }));
}

// ---------------- Pipeline ----------------
export async function pipelineEvidence(ctx: ServiceContext, c: Campaign): Promise<PipelineEvidence> {
  const [posts, emails, page] = await Promise.all([
    ctx.store.query<MarketingPost>(COLLECTIONS.marketingPosts, { where: [['campaignId', '==', c.id]], orderBy: [['scheduledFor', 'asc']], limit: 300 }),
    ctx.store.query<MarketingEmail>(COLLECTIONS.marketingEmails, { where: [['campaignId', '==', c.id]], orderBy: [['createdAt', 'desc']], limit: 100 }),
    c.landingPageId ? ctx.store.get<CmsDocument>(COLLECTIONS.cmsDocuments, c.landingPageId) : null,
  ]);
  const n = (p: string[], e: string[], d: string[]) => posts.filter((x) => p.includes(x.status)).length + emails.filter((x) => e.includes(x.status)).length + (page && d.includes(page.status) ? 1 : 0);
  return {
    contentItems: posts.filter((p) => p.status !== 'CANCELLED').length + emails.filter((e) => e.status !== 'CANCELLED').length + (page && page.status !== 'ARCHIVED' ? 1 : 0),
    approvedItems: n(['APPROVED', 'PUBLISHING', 'PUBLISHED'], ['APPROVED', 'SENDING', 'SENT'], ['APPROVED', 'SCHEDULED', 'PUBLISHED']),
    publishedItems: n(['PUBLISHED'], ['SENT'], ['PUBLISHED']),
  };
}

export async function getPipeline(ctx: ServiceContext, actor: Actor, id: string) {
  requirePermission(actor, 'marketing:report');
  const c = need(await ctx.store.get<Campaign>(COLLECTIONS.campaigns, id), 'Campaign');
  const [history, evidence, reports] = await Promise.all([
    ctx.store.query<CampaignStageEntry>(COLLECTIONS.campaignStages, { where: [['campaignId', '==', id]], orderBy: [['at', 'desc']], limit: 200 }),
    pipelineEvidence(ctx, c),
    ctx.store.query<CampaignReport>(COLLECTIONS.campaignReports, { where: [['campaignId', '==', id]], limit: 20 }),
  ]);
  const people = await ctx.store.getMany<UserProfile>(COLLECTIONS.users, [...new Set(history.map((h) => h.byUid))]);
  const names = Object.fromEntries(people.map((u) => [u.uid, u.displayName]));
  const stage = c.stage ?? 'BRIEF';
  return { stage, done: !!c.pipelineDoneAt, blocker: c.pipelineDoneAt ? null : stageBlocker(stage, c, evidence), evidence, history: history.map((h) => ({ ...h, byName: names[h.byUid] ?? null })), reports };
}

/** Finish the current stage (its evidence is checked here, not in the browser) or send the campaign back to an earlier one. */
export async function actOnPipeline(ctx: ServiceContext, actor: Actor, id: string, input: z.infer<typeof pipelineActionSchema>) {
  requirePermission(actor, 'marketing:work');
  const evidence = await pipelineEvidence(ctx, need(await ctx.store.get<Campaign>(COLLECTIONS.campaigns, id), 'Campaign'));
  await ctx.store.transaction(async (tx) => {
    const c = need(await tx.get<Campaign>(COLLECTIONS.campaigns, id), 'Campaign');
    const stage = c.stage ?? 'BRIEF';
    if (c.status === 'ARCHIVED') throw new DomainError('INVALID_TRANSITION', 'This campaign is archived');
    if (input.stage !== stage || (c.pipelineDoneAt && input.action === 'FINISH')) throw new DomainError('CONFLICT', 'This campaign has moved on. Reload the page');
    const now = ctx.now().toISOString();
    let to = nextStage(stage);
    if (input.action === 'FINISH') {
      const blocker = stageBlocker(stage, c, evidence);
      if (blocker) throw new DomainError('INVALID_TRANSITION', blocker);
    } else {
      if (PIPELINE_STAGES.indexOf(input.toStage) >= PIPELINE_STAGES.indexOf(stage)) throw new DomainError('VALIDATION_FAILED', 'Choose an earlier stage');
      to = input.toStage;
    }
    const entry: CampaignStageEntry = { id: newId('stg'), campaignId: id, stage, action: input.action === 'FINISH' ? 'COMPLETED' : 'SENT_BACK', toStage: to, record: input.record, byUid: actor.uid, at: now };
    tx.create(COLLECTIONS.campaignStages, entry.id, entry);
    tx.update(COLLECTIONS.campaigns, id, { stage: to ?? stage, pipelineDoneAt: input.action === 'FINISH' && !to ? now : null, updatedAt: now });
    auditTx(tx, auditEntry(ctx, actor, input.action === 'FINISH' ? 'campaign.stage_finished' : 'campaign.stage_sent_back', { kind: 'campaign', id }, { before: { stage }, after: { stage: to ?? 'DONE' } }));
  });
  return getPipeline(ctx, actor, id);
}

/** Automation: an empty landing page draft for the campaign, linked both ways. Safe to repeat. */
export async function createLandingPage(ctx: ServiceContext, campaignId: string) {
  await ctx.store.transaction(async (tx) => {
    const c = await tx.get<Campaign>(COLLECTIONS.campaigns, campaignId);
    if (!c || c.landingPageId) return;
    const slug = `campaign-${c.code}`;
    const clash = await tx.query<CmsDocument>(COLLECTIONS.cmsDocuments, { where: [['type', 'in', ['PAGE', 'LANDING_PAGE', 'FAQ']], ['slug', '==', slug]], limit: 1 });
    if (clash.length) throw new DomainError('CONFLICT', `A page already uses the address /${slug}`);
    const now = ctx.now().toISOString();
    const docId = newId('cms');
    const rev: CmsRevision = { id: newId('rev'), documentId: docId, number: 1, title: c.name, excerpt: null, coverAssetId: null, blocks: [], seo: { title: c.name, description: '' }, authorUid: c.ownerUid, createdAt: now };
    const doc: CmsDocument = { id: docId, type: 'LANDING_PAGE', slug, title: c.name, status: 'DRAFT', draftRevisionId: rev.id, publishedRevisionId: null, scheduledFor: null, authorUid: c.ownerUid, reviewerUid: null, publisherUid: null, reviewNote: null, createdAt: now, updatedAt: now, publishedAt: null };
    tx.create(COLLECTIONS.cmsDocuments, doc.id, doc);
    tx.create(COLLECTIONS.cmsRevisions, rev.id, rev);
    tx.update(COLLECTIONS.campaigns, c.id, { landingPageId: doc.id, landingPath: `/${slug}`, updatedAt: now });
    auditTx(tx, auditEntry(ctx, { uid: 'system', roles: [] }, 'campaign.landing_page_created', { kind: 'campaign', id: c.id }, { after: { pageId: doc.id, slug } }));
  });
}

// ---------------- Command centre ----------------
const MARKETING_KINDS = ['campaign', 'marketing_post', 'marketing_email', 'marketing_task', 'marketing_responsibility', 'marketing_connection', 'marketing_niche', 'marketing_plan', 'marketing_brand', 'ai_run', 'ai_settings'];

/** Who did what, without the stored before and after values. */
export async function marketingActivity(ctx: ServiceContext, actor: Actor, limit = 100) {
  requirePermission(actor, 'marketing:report');
  const rows = await ctx.store.query<AuditLog>(COLLECTIONS.auditLogs, { where: [['resource.kind', 'in', MARKETING_KINDS]], orderBy: [['at', 'desc']], limit });
  const people = new Map((await ctx.store.getMany<UserProfile>(COLLECTIONS.users, [...new Set(rows.map((r) => r.actorUid).filter((u) => u !== 'system'))])).map((u) => [u.uid, u.displayName]));
  const names = new Map<string, string>();
  for (const [kind, collection] of [['campaign', COLLECTIONS.campaigns], ['marketing_post', COLLECTIONS.marketingPosts], ['marketing_email', COLLECTIONS.marketingEmails], ['marketing_task', COLLECTIONS.marketingTasks]] as const) {
    const ids = [...new Set(rows.filter((r) => r.resource.kind === kind).map((r) => r.resource.id))];
    if (ids.length) for (const x of await ctx.store.getMany<{ id: string; name?: string; title?: string; subject?: string }>(collection, ids)) names.set(x.id, x.name ?? x.title ?? x.subject ?? x.id);
  }
  return rows.map((r) => ({ id: r.id, at: r.at, action: r.action, kind: r.resource.kind, name: names.get(r.resource.id) ?? MARKETING_RESPONSIBILITIES[r.resource.id as MarketingResponsibility]?.title ?? CONNECTION_GUIDE[r.resource.id as ConnectionId]?.name ?? null, by: r.actorUid === 'system' ? 'Automation' : (people.get(r.actorUid) ?? 'Former user') }));
}

export async function marketingOverview(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'marketing:work');
  const S = ctx.store;
  const now = ctx.now();
  const week = new Date(now.getTime() + 7 * 86400_000).toISOString();
  const review = [['status', '==', 'IN_REVIEW']] as [string, '==', string][];
  const [campaigns, postReview, emailReview, upcoming, problems, tasks, roles, activity] = await Promise.all([
    S.query<Campaign>(COLLECTIONS.campaigns, { orderBy: [['updatedAt', 'desc']], limit: 300 }),
    S.query<MarketingPost>(COLLECTIONS.marketingPosts, { where: review, orderBy: [['scheduledFor', 'asc']], limit: 100 }),
    S.query<MarketingEmail>(COLLECTIONS.marketingEmails, { where: review, limit: 100 }),
    S.query<MarketingPost>(COLLECTIONS.marketingPosts, { where: [['status', '==', 'APPROVED'], ['scheduledFor', '<=', week]], orderBy: [['scheduledFor', 'desc']], limit: 200 }),
    S.query<MarketingPost>(COLLECTIONS.marketingPosts, { where: [['status', '==', 'FAILED']], orderBy: [['scheduledFor', 'desc']], limit: 50 }),
    listMarketingTasks(ctx, actor, true), listResponsibilities(ctx, actor), marketingActivity(ctx, actor, 12),
  ]);
  const live = campaigns.filter((c) => ['APPROVED', 'ACTIVE', 'PAUSED'].includes(c.status));
  const spend = await Promise.all(live.map(async (c) => (await S.query<CampaignSpend>(COLLECTIONS.campaignSpend, { where: [['campaignId', '==', c.id]], limit: 1000 })).reduce((s, x) => s + x.amountMinor, 0)));
  const at = now.toISOString();
  const post = (p: MarketingPost) => ({ id: p.id, title: p.title, platform: p.platform, scheduledFor: p.scheduledFor, reviewNote: p.reviewNote });
  return {
    stages: PIPELINE_STAGES.map((stage) => ({ stage, campaigns: campaigns.filter((c) => c.status !== 'ARCHIVED' && !c.pipelineDoneAt && (c.stage ?? 'BRIEF') === stage).map((c) => ({ id: c.id, name: c.name, status: c.status, type: c.type ?? null, endsOn: c.endsOn })) })),
    approvals: [
      ...campaigns.filter((c) => c.status === 'IN_REVIEW').map((c) => ({ kind: 'Campaign', name: c.name, link: `/marketing/campaigns/${c.id}` })),
      ...postReview.map((p) => ({ kind: 'Post', name: p.title, link: `/marketing/calendar?date=${p.scheduledFor}` })),
      ...emailReview.map((e) => ({ kind: 'Email', name: e.subject, link: `/marketing/campaigns/${e.campaignId}` })),
    ],
    upcoming: upcoming.filter((p) => p.scheduledFor > at).reverse().map(post), overdue: upcoming.filter((p) => p.scheduledFor <= at).map(post), failed: problems.map(post),
    tasks: { open: tasks.length, mine: tasks.filter((t) => t.assigneeUid === actor.uid).length, overdue: tasks.filter((t) => t.dueAt < at).length, unassigned: tasks.filter((t) => !t.assigneeUid).length },
    budgets: live.map((c, i) => ({ id: c.id, name: c.name, status: c.status, budgetMinor: c.budgetMinor, spendMinor: spend[i]! })),
    unstaffed: roles.filter((r) => !r.people.length).length, responsibilities: roles.length, activity,
  };
}

// ---------------- Connections ----------------
export async function listConnections(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'marketing:work');
  const checks = new Map((await ctx.store.query<ConnectionCheck>(COLLECTIONS.marketingConnections, { limit: 50 })).map((c) => [c.id, c]));
  return CONNECTION_IDS.map((id) => {
    const g = CONNECTION_GUIDE[id];
    const connector = ctx.integrations.marketing[id];
    const ready = !!connector || (id === 'EMAIL' && !!ctx.integrations.email);
    // A stored check says nothing once the settings are gone.
    const check = ready ? (checks.get(id) ?? null) : null;
    const missing = ready ? [] : g.settings.filter((k) => !ctx.env[k] || ctx.env[k] === 'none');
    // Not ready, but it once answered: its settings were taken away. Some settings but not all: someone has begun.
    const waiting: ConnectionState = checks.get(id)?.ok ? 'DISCONNECTED' : missing.length < g.settings.length ? 'AWAITING_AUTHORISATION' : 'NOT_CONNECTED';
    const state: ConnectionState = g.byHand ? 'BY_HAND' : !ready ? waiting : !check ? 'NOT_TESTED' : check.ok ? 'CONNECTED' : failureState(check.error);
    return { id, name: g.name, does: g.does, steps: g.steps, note: g.byHand ?? null, state, missing, check, canTest: !!connector, publishes: connector?.publish?.platform ?? null };
  });
}

export async function testConnection(ctx: ServiceContext, actor: Actor, id: string) {
  requirePermission(actor, 'marketing:approve');
  const key = CONNECTION_IDS.find((x) => x === id);
  if (!key) throw new DomainError('NOT_FOUND', 'Connection not found');
  const connector = ctx.integrations.marketing[key];
  if (!connector) throw new DomainError('INTEGRATION_UNAVAILABLE', `${CONNECTION_GUIDE[key].name} is not set up`);
  const r = await connector.test().then((account) => ({ ok: true, account, error: null }), (e: Error) => ({ ok: false, account: null, error: e.message.slice(0, 300) }));
  const check: ConnectionCheck = { id: key, ...r, checkedBy: actor.uid, checkedAt: ctx.now().toISOString() };
  await ctx.store.set(COLLECTIONS.marketingConnections, key, check);
  await audit(ctx, auditEntry(ctx, actor, 'marketing.connection_tested', { kind: 'marketing_connection', id: key }, { after: { ok: r.ok } }));
  return check;
}

/** Figures straight from connected platforms. Anything not connected, or that fails, is said to be so and has no figures. */
export async function platformInsights(ctx: ServiceContext, actor: Actor, q: { from: string; to: string }) {
  requirePermission(actor, 'marketing:report');
  return Promise.all((['GOOGLE_ANALYTICS', 'SEARCH_CONSOLE', 'GOOGLE_ADS', 'YOUTUBE'] as const).map(async (id) => {
    const base = { id, name: CONNECTION_GUIDE[id].name, figures: null as Record<string, number> | null, error: null as string | null, connected: false };
    const c = ctx.integrations.marketing[id];
    if (!c?.insights) return base;
    return c.insights(q.from, q.to).then((figures) => ({ ...base, connected: true, figures }), (e: Error) => ({ ...base, connected: true, error: e.message.slice(0, 300) }));
  }));
}
