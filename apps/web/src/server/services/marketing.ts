import { randomBytes } from 'node:crypto';
import {
  CAMPAIGN_TRANSITIONS, DomainError, EMAIL_TRANSITIONS, POST_TRANSITIONS, QUALIFIED_STAGES, acquisitionType, assertTransition, contentBlockers, failureState, isPlatformUrl, postPath, trackedPath,
  type AcquisitionType, type Actor, type Campaign, type CampaignSpend, type Commission, type DomainEvent, type Lead, type MediaAsset, type PostAsset, type PublishAttempt, type CampaignReport, type CmsDocument, type MarketingDelivery, type MarketingEmail,
  type MarketingPost, type MarketingTask, type NicheId, type PostRevision, type Property, type SocialPlatform, type SavedSearch, type SourcingOpportunity, type UserProfile,
} from '@dwell-east/domain';
import { hasPermission, requirePermission } from '@dwell-east/permissions';
import type { campaignActionSchema, campaignInputSchema, campaignSpendSchema, marketingEmailActionSchema, marketingEmailInputSchema, postActionSchema, postInputSchema, postRepeatSchema, z } from '@dwell-east/validation';
import { newId, toMinorUnits } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Tx } from '../store/types';
import { auditEntry, auditTx } from './audit';
import { campaignIdFor } from './attribution';
import { PublishError } from '../integrations/marketing';
import { recordMarketingConsentTx } from './consent';
import { assertMarketer } from './marketing-department';
import { dispatchEvents, makeEvent, recordEventTx } from './events';

/** Work must be approved by someone other than its author (super admins are exempt, as in the CMS). */
function assertReviewer(actor: Actor, authorUid: string) {
  requirePermission(actor, 'marketing:approve');
  if (authorUid === actor.uid && !hasPermission(actor, 'settings:manage')) throw new DomainError('FORBIDDEN', 'Another manager must approve your work');
}
const assertDraft = (status: string) => {
  if (status !== 'DRAFT') throw new DomainError('INVALID_TRANSITION', 'Only drafts can be edited. Ask a manager to return it to draft.');
};
function reviewRequested(ctx: ServiceContext, tx: Tx, actor: Actor, kind: string, id: string, name: string, link: string, events: DomainEvent[]) {
  const ev = makeEvent(ctx, 'marketing.review_requested', actor.uid, { kind, id }, { name, link });
  recordEventTx(tx, ev);
  events.push(ev);
}
async function need<T>(p: Promise<T | null>, what: string): Promise<T> {
  const v = await p;
  if (!v) throw new DomainError('NOT_FOUND', `${what} not found`);
  return v;
}

// ---------------- Campaigns ----------------
type CampaignInput = z.infer<typeof campaignInputSchema>;
const campaignFields = (i: CampaignInput) => ({ name: i.name, objective: i.objective, channels: [...new Set(i.channels)], audience: i.audience, budgetMinor: toMinorUnits(i.budget), startsOn: i.startsOn, endsOn: i.endsOn, landingPath: i.landingPath, type: i.type });

/** `plan` is set only by the plan service. */
export async function createCampaign(ctx: ServiceContext, actor: Actor, input: CampaignInput, plan?: { planId: string; niche: NicheId }) {
  requirePermission(actor, 'marketing:work');
  const now = ctx.now().toISOString();
  const c: Campaign = { id: campaignIdFor(input.code), code: input.code, ...campaignFields(input), status: 'DRAFT', stage: 'BRIEF', pipelineDoneAt: null, landingPageId: null, ownerUid: actor.uid, approvedBy: null, reviewNote: null, ...plan, createdAt: now, updatedAt: now };
  const ev = makeEvent(ctx, 'marketing.campaign_created', actor.uid, { kind: 'campaign', id: c.id }, { name: c.name, wantsLandingPage: input.createLandingPage });
  await ctx.store.transaction(async (tx) => {
    if (await tx.get(COLLECTIONS.campaigns, c.id)) throw new DomainError('CONFLICT', 'That tracking code is already used');
    tx.create(COLLECTIONS.campaigns, c.id, c);
    auditTx(tx, auditEntry(ctx, actor, 'campaign.created', { kind: 'campaign', id: c.id }, { after: c }));
    recordEventTx(tx, ev);
  });
  await dispatchEvents(ctx, [ev]);
  return (await ctx.store.get<Campaign>(COLLECTIONS.campaigns, c.id)) ?? c; // automation may have added its landing page
}

export async function updateCampaign(ctx: ServiceContext, actor: Actor, id: string, input: CampaignInput) {
  requirePermission(actor, 'marketing:work');
  return ctx.store.transaction(async (tx) => {
    const c = await need(tx.get<Campaign>(COLLECTIONS.campaigns, id), 'Campaign');
    assertDraft(c.status);
    if (input.code !== c.code) throw new DomainError('VALIDATION_FAILED', 'The tracking code cannot change, because links may already use it');
    const next: Campaign = { ...c, ...campaignFields(input), updatedAt: ctx.now().toISOString() };
    tx.set(COLLECTIONS.campaigns, id, next);
    auditTx(tx, auditEntry(ctx, actor, 'campaign.updated', { kind: 'campaign', id }, { before: c, after: next }));
    return next;
  });
}

export async function actOnCampaign(ctx: ServiceContext, actor: Actor, id: string, input: z.infer<typeof campaignActionSchema>) {
  requirePermission(actor, 'marketing:work');
  const events: DomainEvent[] = [];
  const result = await ctx.store.transaction(async (tx) => {
    const c = await need(tx.get<Campaign>(COLLECTIONS.campaigns, id), 'Campaign');
    const to = ({ SUBMIT: 'IN_REVIEW', APPROVE: 'APPROVED', RETURN: 'DRAFT', ACTIVATE: 'ACTIVE', PAUSE: 'PAUSED', COMPLETE: 'COMPLETED', ARCHIVE: 'ARCHIVED' } as const)[input.action];
    assertTransition('Campaign', CAMPAIGN_TRANSITIONS, c.status, to);
    if (input.action === 'APPROVE') assertReviewer(actor, c.ownerUid);
    if (input.action === 'RETURN') requirePermission(actor, 'marketing:approve');
    const today = new Date(ctx.now().getTime() + 3 * 3600_000).toISOString().slice(0, 10);
    if (input.action === 'ACTIVATE' && c.endsOn < today) throw new DomainError('VALIDATION_FAILED', 'This campaign’s end date has passed');
    const page = input.action === 'ACTIVATE' && c.landingPageId ? await tx.get<CmsDocument>(COLLECTIONS.cmsDocuments, c.landingPageId) : null;
    if (page && page.status !== 'PUBLISHED' && c.landingPath === `/${page.slug}`) throw new DomainError('INVALID_TRANSITION', 'Publish the campaign’s landing page first, or its links will lead nowhere');
    const next: Campaign = { ...c, status: to, updatedAt: ctx.now().toISOString(), approvedBy: input.action === 'APPROVE' ? actor.uid : to === 'DRAFT' ? null : c.approvedBy, reviewNote: input.action === 'RETURN' ? input.note : input.action === 'SUBMIT' ? null : c.reviewNote };
    tx.set(COLLECTIONS.campaigns, id, next);
    if (input.action === 'SUBMIT') reviewRequested(ctx, tx, actor, 'campaign', id, c.name, `/marketing/campaigns/${id}`, events);
    if (to === 'COMPLETED') campaignCompleted(ctx, tx, actor.uid, c, events);
    auditTx(tx, auditEntry(ctx, actor, `campaign.${input.action.toLowerCase()}`, { kind: 'campaign', id }, { before: { status: c.status }, after: { status: to } }));
    return next;
  });
  await dispatchEvents(ctx, events);
  return result;
}

function campaignCompleted(ctx: ServiceContext, tx: Tx, actorUid: string, c: Campaign, events: DomainEvent[]) {
  const ev = makeEvent(ctx, 'marketing.campaign_completed', actorUid, { kind: 'campaign', id: c.id }, { name: c.name });
  recordEventTx(tx, ev);
  events.push(ev);
}

/** Cron: complete campaigns the day after they end. One with an email still going out waits for it to finish. */
export async function completeEndedCampaigns(ctx: ServiceContext) {
  const today = new Date(ctx.now().getTime() + 3 * 3600_000).toISOString().slice(0, 10);
  const open = await ctx.store.query<Campaign>(COLLECTIONS.campaigns, { where: [['status', 'in', ['ACTIVE', 'PAUSED']], ['endsOn', '<', today]], limit: 100 });
  const events: DomainEvent[] = [];
  for (const o of open) {
    await ctx.store.transaction(async (tx) => {
      const c = await tx.get<Campaign>(COLLECTIONS.campaigns, o.id);
      if (!c || !['ACTIVE', 'PAUSED'].includes(c.status) || c.endsOn >= today) return;
      const sending = await tx.query<MarketingEmail>(COLLECTIONS.marketingEmails, { where: [['campaignId', '==', c.id], ['status', '==', 'SENDING']], limit: 1 });
      if (sending.length && c.status === 'ACTIVE') return;
      tx.update(COLLECTIONS.campaigns, c.id, { status: 'COMPLETED', updatedAt: ctx.now().toISOString() });
      auditTx(tx, auditEntry(ctx, { uid: 'system', roles: [] }, 'campaign.complete', { kind: 'campaign', id: c.id }, { before: { status: c.status }, after: { status: 'COMPLETED' } }));
      campaignCompleted(ctx, tx, 'system', c, events);
    });
  }
  await dispatchEvents(ctx, events);
  return events.length;
}

/** Automation: keep the figures as they stand when a campaign ends. One report per completion. */
export async function saveCampaignReport(ctx: ServiceContext, campaignId: string, key: string) {
  const d = await campaignDetail(ctx, campaignId);
  const report: CampaignReport = {
    id: `rep_${key}`, campaignId, figures: d.results, postsPublished: d.posts.filter((p) => p.status === 'PUBLISHED').length, postsFailed: d.posts.filter((p) => p.status === 'FAILED').length,
    emailsSubmitted: d.emails.reduce((s, e) => s + e.submitted, 0), createdAt: ctx.now().toISOString(),
  };
  await ctx.store.set(COLLECTIONS.campaignReports, report.id, report);
}

export async function listCampaigns(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'marketing:report');
  return ctx.store.query<Campaign>(COLLECTIONS.campaigns, { orderBy: [['updatedAt', 'desc']], limit: 300 });
}

export async function getCampaign(ctx: ServiceContext, actor: Actor, id: string) {
  requirePermission(actor, 'marketing:report');
  return campaignDetail(ctx, id);
}

async function campaignDetail(ctx: ServiceContext, id: string) {
  const campaign = await need(ctx.store.get<Campaign>(COLLECTIONS.campaigns, id), 'Campaign');
  const [spend, posts, emails, leads, opportunities] = await Promise.all([
    ctx.store.query<CampaignSpend>(COLLECTIONS.campaignSpend, { where: [['campaignId', '==', id]], orderBy: [['spentOn', 'desc']], limit: 500 }),
    ctx.store.query<MarketingPost>(COLLECTIONS.marketingPosts, { where: [['campaignId', '==', id]], orderBy: [['scheduledFor', 'asc']], limit: 300 }),
    ctx.store.query<MarketingEmail>(COLLECTIONS.marketingEmails, { where: [['campaignId', '==', id]], orderBy: [['createdAt', 'desc']], limit: 100 }),
    ctx.store.query<Lead>(COLLECTIONS.leads, { where: [['campaignId', '==', id]], limit: 5000 }),
    ctx.store.query<SourcingOpportunity>(COLLECTIONS.sourcingOpportunities, { where: [['campaignId', '==', id]], limit: 5000 }),
  ]);
  const revenue = await revenueFor(ctx, leads);
  return { campaign, spend, posts, emails, results: summarise(leads, spend, revenue, opportunities) };
}

export async function recordSpend(ctx: ServiceContext, actor: Actor, id: string, input: z.infer<typeof campaignSpendSchema>) {
  requirePermission(actor, 'marketing:work');
  return ctx.store.transaction(async (tx) => {
    const c = await need(tx.get<Campaign>(COLLECTIONS.campaigns, id), 'Campaign');
    if (c.status === 'DRAFT' || c.status === 'IN_REVIEW') throw new DomainError('INVALID_TRANSITION', 'Spend can be recorded once the campaign is approved');
    const rows = await tx.query<CampaignSpend>(COLLECTIONS.campaignSpend, { where: [['campaignId', '==', id]], limit: 1000 });
    const amountMinor = toMinorUnits(input.amount);
    if (rows.filter((r) => r.channel === input.channel).reduce((s, r) => s + r.amountMinor, 0) + amountMinor < 0) throw new DomainError('VALIDATION_FAILED', 'A correction cannot take this channel’s spend below zero');
    const row: CampaignSpend = { id: newId('spd'), campaignId: id, channel: input.channel, amountMinor, spentOn: input.spentOn, reference: input.reference, recordedBy: actor.uid, at: ctx.now().toISOString() };
    tx.create(COLLECTIONS.campaignSpend, row.id, row);
    auditTx(tx, auditEntry(ctx, actor, 'campaign.spend_recorded', { kind: 'campaign', id }, { after: row }));
    return row;
  });
}

// ---------------- Social posts ----------------
const publisherFor = (ctx: ServiceContext, platform: SocialPlatform) => Object.values(ctx.integrations.marketing).find((c) => c.publish?.platform === platform)?.publish ?? null;
/** Platforms this deployment can publish to by itself. */
export const publishablePlatforms = (ctx: ServiceContext) => Object.values(ctx.integrations.marketing).flatMap((c) => (c.publish ? [c.publish.platform] : []));

function logAttempt(ctx: ServiceContext, tx: Tx, p: MarketingPost, a: Pick<PublishAttempt, 'mode' | 'outcome' | 'detail' | 'url' | 'byUid'>) {
  const row: PublishAttempt = { id: newId('pub'), postId: p.id, platform: p.platform, ...a, at: ctx.now().toISOString() };
  tx.create(COLLECTIONS.publishAttempts, row.id, row);
}
function postEvent(ctx: ServiceContext, tx: Tx, type: 'marketing.post_failed' | 'marketing.post_approved', actorUid: string, p: MarketingPost, data: Record<string, unknown>, events: DomainEvent[]) {
  const ev = makeEvent(ctx, type, actorUid, { kind: 'marketing_post', id: p.id }, { uid: p.assigneeUid, name: p.title, scheduledFor: p.scheduledFor, ...data });
  recordEventTx(tx, ev);
  events.push(ev);
}

/** Why a post about this listing must not go out, or null. */
const offMarket = (p: Property | null) => (p?.status === 'AVAILABLE' ? null : 'The listing this promotes is no longer on the market');

/** `made` is set only by our own services: a draft a person chose to keep from the assistant, or a repeat. */
export async function savePost(ctx: ServiceContext, actor: Actor, input: z.infer<typeof postInputSchema>, id?: string, made?: { id: string; origin: MarketingPost['origin']; aiRunId?: string }) {
  requirePermission(actor, 'marketing:work');
  if (input.campaignId) await need(ctx.store.get(COLLECTIONS.campaigns, input.campaignId), 'Campaign');
  const assigneeUid = input.assigneeUid ?? actor.uid;
  await assertMarketer(ctx, assigneeUid);
  const media = input.assetIds.length ? await ctx.store.getMany<MediaAsset>(COLLECTIONS.mediaAssets, input.assetIds) : [];
  if (media.length !== new Set(input.assetIds).size) throw new DomainError('VALIDATION_FAILED', 'One of the images no longer exists');
  const assets: PostAsset[] = media.map((m) => ({ id: m.id, url: m.url, alt: m.alt, mimeType: m.mimeType }));
  if (input.publishMode === 'AUTOMATIC') {
    const p = publisherFor(ctx, input.platform);
    if (!p) throw new DomainError('INTEGRATION_UNAVAILABLE', 'No account is connected for this platform, so it cannot publish by itself');
    const problem = p.problem({ assets });
    if (problem) throw new DomainError('VALIDATION_FAILED', problem, { assetIds: problem });
  }
  if (input.variantOf) await need(ctx.store.get(COLLECTIONS.marketingPosts, input.variantOf), 'Original post');
  if (input.propertyId) {
    const problem = offMarket(await ctx.store.get<Property>(COLLECTIONS.properties, input.propertyId));
    if (problem) throw new DomainError('VALIDATION_FAILED', 'Choose a listing that is on the market', { propertyId: problem });
  }
  for (let next = input.dependsOnId, i = 0; next; i++) {
    if (next === id || i > 20) throw new DomainError('VALIDATION_FAILED', 'Two posts cannot wait for each other', { dependsOnId: 'Choose another post' });
    next = (await need(ctx.store.get<MarketingPost>(COLLECTIONS.marketingPosts, next), 'Post to wait for')).dependsOnId ?? null;
  }
  const now = ctx.now().toISOString();
  const fields = { campaignId: input.campaignId, platform: input.platform, title: input.title, text: input.text, linkPath: input.linkPath, scheduledFor: new Date(input.scheduledFor).toISOString(), assigneeUid, assets, variantOf: input.variantOf, publishMode: input.publishMode, attempts: 0, nextAttemptAt: null };
  const keep = <T>(v: T | undefined, old: T) => (v === undefined ? old : v);
  return ctx.store.transaction(async (tx) => {
    const before = id ? await need(tx.get<MarketingPost>(COLLECTIONS.marketingPosts, id), 'Post') : null;
    if (before) assertDraft(before.status);
    const existing = made ? await tx.get<MarketingPost>(COLLECTIONS.marketingPosts, made.id) : null;
    if (existing) return existing; // the same click, twice
    const extra = { niche: keep(input.niche, before?.niche ?? null), format: keep(input.format, before?.format), brief: keep(input.brief, before?.brief ?? null), propertyId: keep(input.propertyId, before?.propertyId ?? null), dependsOnId: keep(input.dependsOnId, before?.dependsOnId ?? null) };
    if (!extra.format) delete extra.format; // Firestore does not store undefined
    const version = (before?.version ?? 1) + (before ? 1 : 0);
    if (before) {
      const old: PostRevision = { id: `${before.id}_v${before.version ?? 1}`, postId: before.id, version: before.version ?? 1, title: before.title, text: before.text, brief: before.brief ?? null, assetIds: (before.assets ?? []).map((a) => a.id), replacedBy: actor.uid, at: now };
      tx.set(COLLECTIONS.postRevisions, old.id, old);
    }
    const post: MarketingPost = before
      ? { ...before, ...fields, ...extra, version, dueNotifiedAt: null, updatedAt: now }
      : { id: made?.id ?? newId('pst'), ...fields, ...extra, version, origin: made?.origin ?? 'PERSON', aiRunId: made?.aiRunId ?? null, archivedAt: null, status: 'DRAFT', authorUid: actor.uid, approvedBy: null, reviewNote: null, publishedUrl: null, publishedAt: null, dueNotifiedAt: null, createdAt: now, updatedAt: now };
    tx.set(COLLECTIONS.marketingPosts, post.id, post);
    auditTx(tx, auditEntry(ctx, actor, before ? 'post.updated' : 'post.created', { kind: 'marketing_post', id: post.id }, { before, after: post }));
    return post;
  });
}

export async function actOnPost(ctx: ServiceContext, actor: Actor, id: string, input: z.infer<typeof postActionSchema>) {
  requirePermission(actor, 'marketing:work');
  const events: DomainEvent[] = [];
  const result = await ctx.store.transaction(async (tx) => {
    const p = await need(tx.get<MarketingPost>(COLLECTIONS.marketingPosts, id), 'Post');
    const campaign = p.campaignId ? await tx.get<Campaign>(COLLECTIONS.campaigns, p.campaignId) : null;
    const property = p.propertyId ? await tx.get<Property>(COLLECTIONS.properties, p.propertyId) : null;
    const images = input.action === 'APPROVE' ? (await Promise.all((p.assets ?? []).map((a) => tx.get<MediaAsset>(COLLECTIONS.mediaAssets, a.id)))) : [];
    if (p.status === 'PUBLISHING') throw new DomainError('CONFLICT', 'This post is being published right now. Try again in a few minutes');
    if (p.archivedAt) throw new DomainError('INVALID_TRANSITION', 'This post is archived');
    if (input.action === 'ARCHIVE') {
      if (p.status !== 'PUBLISHED' && p.status !== 'CANCELLED') throw new DomainError('INVALID_TRANSITION', 'Only a published or cancelled post can be archived');
      const archived: MarketingPost = { ...p, archivedAt: ctx.now().toISOString(), updatedAt: ctx.now().toISOString() };
      tx.set(COLLECTIONS.marketingPosts, id, archived);
      auditTx(tx, auditEntry(ctx, actor, 'post.archive', { kind: 'marketing_post', id }, { after: { archivedAt: archived.archivedAt } }));
      return archived;
    }
    if (input.action === 'RESCHEDULE') {
      if (!['DRAFT', 'IN_REVIEW', 'APPROVED'].includes(p.status)) throw new DomainError('INVALID_TRANSITION', 'Only a post that has not gone out can be moved');
      const scheduledFor = new Date(input.scheduledFor).toISOString();
      if (scheduledFor <= ctx.now().toISOString()) throw new DomainError('VALIDATION_FAILED', 'Choose a time in the future', { scheduledFor: 'Choose a time in the future' });
      const moved: MarketingPost = { ...p, scheduledFor, dueNotifiedAt: null, nextAttemptAt: null, updatedAt: ctx.now().toISOString() };
      tx.set(COLLECTIONS.marketingPosts, id, moved);
      auditTx(tx, auditEntry(ctx, actor, 'post.reschedule', { kind: 'marketing_post', id }, { before: { scheduledFor: p.scheduledFor }, after: { scheduledFor } }));
      return moved;
    }
    const to = ({ SUBMIT: 'IN_REVIEW', APPROVE: 'APPROVED', RETURN: 'DRAFT', MARK_PUBLISHED: 'PUBLISHED', MARK_FAILED: 'FAILED', RETRY: 'APPROVED', CANCEL: 'CANCELLED' } as const)[input.action];
    // RETRY and APPROVE both lead to APPROVED; keep them on their own paths so RETRY cannot stand in for a review.
    if (input.action === 'RETRY' && p.status !== 'FAILED') throw new DomainError('INVALID_TRANSITION', 'Only a failed post can be retried');
    if (input.action === 'APPROVE' && p.status !== 'IN_REVIEW') throw new DomainError('INVALID_TRANSITION', 'Only a post in review can be approved');
    assertTransition('Post', POST_TRANSITIONS, p.status, to);
    if (input.action === 'APPROVE') assertReviewer(actor, p.authorUid);
    if (input.action === 'RETURN') requirePermission(actor, 'marketing:approve');
    const now = ctx.now().toISOString();
    if (p.propertyId && (input.action === 'APPROVE' || input.action === 'RETRY')) {
      const problem = offMarket(property);
      if (problem) throw new DomainError('INVALID_TRANSITION', problem);
    }
    if (input.action === 'APPROVE') {
      const [problem] = [...contentBlockers([p.title, p.text, ...(p.brief?.script ?? [])].join('\n')), ...images.flatMap((m) => imageProblem(m, p, now))];
      if (problem) throw new DomainError('INVALID_TRANSITION', `This cannot be approved yet. ${problem}`);
    }
    if (input.action === 'MARK_PUBLISHED') {
      if (!isPlatformUrl(p.platform, input.url)) throw new DomainError('VALIDATION_FAILED', `Paste the live link to the post on ${p.platform.charAt(0)}${p.platform.slice(1).toLowerCase()}`);
      if (campaign && campaign.status !== 'ACTIVE') throw new DomainError('INVALID_TRANSITION', 'Activate the campaign before publishing its posts');
    }
    const next: MarketingPost = {
      ...p, status: to, updatedAt: now,
      approvedBy: input.action === 'APPROVE' ? actor.uid : to === 'DRAFT' ? null : p.approvedBy,
      reviewNote: 'note' in input ? input.note : input.action === 'SUBMIT' || input.action === 'RETRY' ? null : p.reviewNote,
      ...(input.action === 'RETRY' ? { attempts: 0, nextAttemptAt: null, dueNotifiedAt: null } : {}),
      publishedUrl: input.action === 'MARK_PUBLISHED' ? input.url : p.publishedUrl, publishedAt: input.action === 'MARK_PUBLISHED' ? now : p.publishedAt,
    };
    tx.set(COLLECTIONS.marketingPosts, id, next);
    if (input.action === 'SUBMIT') reviewRequested(ctx, tx, actor, 'marketing_post', id, p.title, `/marketing/calendar?date=${p.scheduledFor}`, events);
    if (input.action === 'APPROVE') postEvent(ctx, tx, 'marketing.post_approved', actor.uid, next, { automatic: p.publishMode === 'AUTOMATIC' }, events);
    if (input.action === 'MARK_PUBLISHED') logAttempt(ctx, tx, p, { mode: 'MANUAL', outcome: 'PUBLISHED', detail: null, url: input.url, byUid: actor.uid });
    if (input.action === 'MARK_FAILED') {
      logAttempt(ctx, tx, p, { mode: 'MANUAL', outcome: 'REJECTED', detail: input.note, url: null, byUid: actor.uid });
      postEvent(ctx, tx, 'marketing.post_failed', actor.uid, next, { reason: input.note }, events);
    }
    auditTx(tx, auditEntry(ctx, actor, `post.${input.action.toLowerCase()}`, { kind: 'marketing_post', id }, { before: { status: p.status }, after: { status: to, publishedUrl: next.publishedUrl } }));
    return next;
  });
  await dispatchEvents(ctx, events);
  return result;
}

/** What stops an image being used in a post. Images without a record rely on the rights statement made at upload. */
function imageProblem(m: MediaAsset | null, p: MarketingPost, now: string): string[] {
  if (!m) return ['One of its images was deleted'];
  const r = m.record;
  if (!r) return m.rightsAttested ? [] : ['Nobody has confirmed the right to use one of its images'];
  if (r.usageEndsOn && r.usageEndsOn < now.slice(0, 10)) return ['The right to use one of its images has ended'];
  if (r.aiGenerated && p.propertyId) return ['An AI-made image cannot promote a real listing'];
  return [];
}

/** Plan the same post again on later dates. Each copy is a new draft with its own review. Repeating the call adds nothing. */
export async function repeatPost(ctx: ServiceContext, actor: Actor, id: string, input: z.infer<typeof postRepeatSchema>) {
  requirePermission(actor, 'marketing:work');
  const p = await need(ctx.store.get<MarketingPost>(COLLECTIONS.marketingPosts, id), 'Post');
  const days = { WEEK: 7, TWO_WEEKS: 14, FOUR_WEEKS: 28 }[input.every];
  const now = ctx.now().toISOString();
  const dates = Array.from({ length: input.times }, (_, i) => new Date(Date.parse(p.scheduledFor) + (i + 1) * days * 86400_000).toISOString()).filter((d) => d > now);
  if (!dates.length) throw new DomainError('VALIDATION_FAILED', 'All of those dates have passed. Move the post first');
  return ctx.store.transaction(async (tx) => {
    const ids = dates.map((d) => `${id}_r${d.slice(0, 10).replaceAll('-', '')}`);
    const existing = await Promise.all(ids.map((x) => tx.get<MarketingPost>(COLLECTIONS.marketingPosts, x)));
    let added = 0;
    for (const [i, copyId] of ids.entries()) {
      if (existing[i]) continue;
      tx.set<MarketingPost>(COLLECTIONS.marketingPosts, copyId, { ...p, id: copyId, scheduledFor: dates[i]!, status: 'DRAFT', authorUid: actor.uid, approvedBy: null, reviewNote: null, publishedUrl: null, publishedAt: null, dueNotifiedAt: null, attempts: 0, nextAttemptAt: null, version: 1, dependsOnId: null, archivedAt: null, createdAt: now, updatedAt: now });
      added++;
    }
    auditTx(tx, auditEntry(ctx, actor, 'post.repeated', { kind: 'marketing_post', id }, { after: { ...input, added } }));
    return { added };
  });
}

export async function postRevisions(ctx: ServiceContext, actor: Actor, id: string) {
  requirePermission(actor, 'marketing:work');
  return ctx.store.query<PostRevision>(COLLECTIONS.postRevisions, { where: [['postId', '==', id]], orderBy: [['version', 'desc']], limit: 50 });
}

export async function listPosts(ctx: ServiceContext, actor: Actor, q: { from: string; to: string }) {
  requirePermission(actor, 'marketing:work');
  return ctx.store.query<MarketingPost>(COLLECTIONS.marketingPosts, { where: [['scheduledFor', '>=', new Date(q.from).toISOString()], ['scheduledFor', '<', new Date(q.to).toISOString()]], orderBy: [['scheduledFor', 'asc']], limit: 500 });
}

export async function marketingTeam(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'marketing:work');
  const lists = await Promise.all((['MARKETING_SPECIALIST', 'MARKETING_MANAGER'] as const).map((r) => ctx.store.query<UserProfile>(COLLECTIONS.users, { where: [['roles', 'array-contains', r]], limit: 200 })));
  return [...new Map(lists.flat().filter((u) => u.status === 'ACTIVE').map((u) => [u.uid, { uid: u.uid, name: u.displayName }])).values()];
}

export async function postAttempts(ctx: ServiceContext, actor: Actor, id: string) {
  requirePermission(actor, 'marketing:work');
  return ctx.store.query<PublishAttempt>(COLLECTIONS.publishAttempts, { where: [['postId', '==', id]], orderBy: [['at', 'desc']], limit: 50 });
}

const MAX_PUBLISH_ATTEMPTS = 3;
const STUCK_MS = 15 * 60_000;

/**
 * Cron: publish due posts set to publish by themselves, and remind the person responsible about the rest. A post is
 * claimed before it is sent. If we cannot tell whether the platform published it, it is never sent again automatically.
 */
export async function notifyDuePosts(ctx: ServiceContext) {
  const now = ctx.now().toISOString();
  let handled = 0;
  const events: DomainEvent[] = [];
  const stuck = await ctx.store.query<MarketingPost>(COLLECTIONS.marketingPosts, { where: [['status', '==', 'PUBLISHING']], limit: 50 });
  for (const p of stuck) if (ctx.now().getTime() - new Date(p.updatedAt).getTime() > STUCK_MS) { await finishPublish(ctx, p.id, { error: 'Publishing was interrupted', sent: 'unknown' }, events); handled++; }

  const due = await ctx.store.query<MarketingPost>(COLLECTIONS.marketingPosts, { where: [['status', '==', 'APPROVED'], ['scheduledFor', '<=', now]], orderBy: [['scheduledFor', 'desc']], limit: 200 });
  for (const d of due) {
    if (d.propertyId && await failOffMarket(ctx, d.id, events)) { handled++; continue; }
    const publisher = d.publishMode === 'AUTOMATIC' ? publisherFor(ctx, d.platform) : null;
    if (publisher) { if (await publishPost(ctx, d.id, publisher, events)) handled++; continue; }
    if (d.dueNotifiedAt) continue;
    await ctx.store.transaction(async (tx) => {
      const p = await tx.get<MarketingPost>(COLLECTIONS.marketingPosts, d.id);
      if (!p || p.status !== 'APPROVED' || p.dueNotifiedAt || p.scheduledFor > now) return;
      tx.update(COLLECTIONS.marketingPosts, p.id, { dueNotifiedAt: now });
      const ev = makeEvent(ctx, 'marketing.post_due', 'system', { kind: 'marketing_post', id: p.id }, { uid: p.assigneeUid, name: p.title });
      recordEventTx(tx, ev);
      events.push(ev);
      handled++;
    });
  }
  await dispatchEvents(ctx, events);
  return handled;
}

/** A post about a home that has gone must never go out, whoever would publish it. */
async function failOffMarket(ctx: ServiceContext, id: string, events: DomainEvent[]) {
  return ctx.store.transaction(async (tx) => {
    const p = await tx.get<MarketingPost>(COLLECTIONS.marketingPosts, id);
    if (!p?.propertyId || p.status !== 'APPROVED') return false;
    const reason = offMarket(await tx.get<Property>(COLLECTIONS.properties, p.propertyId));
    if (!reason) return false;
    tx.update(COLLECTIONS.marketingPosts, id, { status: 'FAILED', reviewNote: reason, nextAttemptAt: null, updatedAt: ctx.now().toISOString() });
    postEvent(ctx, tx, 'marketing.post_failed', 'system', p, { reason }, events);
    auditTx(tx, auditEntry(ctx, { uid: 'system', roles: [] }, 'post.publish_failed', { kind: 'marketing_post', id }, { after: { reason } }));
    return true;
  });
}

async function publishPost(ctx: ServiceContext, id: string, publisher: NonNullable<ReturnType<typeof publisherFor>>, events: DomainEvent[]) {
  const now = ctx.now().toISOString();
  const claimed = await ctx.store.transaction(async (tx) => {
    const p = await tx.get<MarketingPost>(COLLECTIONS.marketingPosts, id);
    if (!p || p.status !== 'APPROVED' || p.scheduledFor > now || (p.nextAttemptAt && p.nextAttemptAt > now)) return null;
    const campaign = p.campaignId ? await tx.get<Campaign>(COLLECTIONS.campaigns, p.campaignId) : null;
    const first = p.dependsOnId ? await tx.get<MarketingPost>(COLLECTIONS.marketingPosts, p.dependsOnId) : null;
    if (p.campaignId && campaign?.status !== 'ACTIVE') return null; // held until the campaign runs
    if (first && first.status !== 'PUBLISHED') return null; // held until the post it follows is out
    const next: MarketingPost = { ...p, status: 'PUBLISHING', attempts: (p.attempts ?? 0) + 1, updatedAt: now };
    tx.set(COLLECTIONS.marketingPosts, id, next);
    return { p: next, campaign };
  });
  if (!claimed) return false;
  const { p, campaign } = claimed;
  const path = postPath(p, campaign);
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  const assets = p.assets ?? [];
  const problem = publisher.problem({ assets });
  const outcome = problem ? { error: problem, sent: false as const } : await publisher.send({ title: p.title, text: p.text, link: path && `${site}${path}`, assets })
    .catch((e: Error) => ({ error: e.message, sent: e instanceof PublishError ? e.sent : ('unknown' as const) }));
  await finishPublish(ctx, id, outcome, events);
  return true;
}

async function finishPublish(ctx: ServiceContext, id: string, r: { id: string; url: string | null } | { error: string; sent: false | 'unknown' }, events: DomainEvent[]) {
  await ctx.store.transaction(async (tx) => {
    const p = await tx.get<MarketingPost>(COLLECTIONS.marketingPosts, id);
    if (!p || p.status !== 'PUBLISHING') return;
    const now = ctx.now();
    const base = { ...p, updatedAt: now.toISOString() };
    const system = { uid: 'system', roles: [] };
    if ('id' in r) {
      tx.set<MarketingPost>(COLLECTIONS.marketingPosts, id, { ...base, status: 'PUBLISHED', publishedUrl: r.url, publishedAt: now.toISOString(), reviewNote: null, nextAttemptAt: null });
      logAttempt(ctx, tx, p, { mode: 'AUTOMATIC', outcome: 'PUBLISHED', detail: r.id, url: r.url, byUid: 'system' });
      auditTx(tx, auditEntry(ctx, system, 'post.published', { kind: 'marketing_post', id }, { after: { platformId: r.id, url: r.url } }));
      return;
    }
    const attempts = p.attempts ?? 1;
    // A refused key or a missing permission will not fix itself, so trying again only hides the problem.
    const retry = r.sent === false && attempts < MAX_PUBLISH_ATTEMPTS && !['EXPIRED', 'PERMISSIONS_INCOMPLETE'].includes(failureState(r.error));
    const note = r.sent === 'unknown' ? `${r.error}. It may have been published: check the platform before trying again.` : r.error;
    tx.set<MarketingPost>(COLLECTIONS.marketingPosts, id, { ...base, status: retry ? 'APPROVED' : 'FAILED', reviewNote: note, nextAttemptAt: retry ? new Date(now.getTime() + 5 * 60_000 * 2 ** (attempts - 1)).toISOString() : null });
    logAttempt(ctx, tx, p, { mode: 'AUTOMATIC', outcome: r.sent === 'unknown' ? 'UNKNOWN' : 'REJECTED', detail: r.error, url: null, byUid: 'system' });
    if (!retry) {
      postEvent(ctx, tx, 'marketing.post_failed', 'system', p, { reason: note }, events);
      auditTx(tx, auditEntry(ctx, system, 'post.publish_failed', { kind: 'marketing_post', id }, { after: { attempts, reason: note } }));
    }
  });
}

// ---------------- Marketing email ----------------
const BATCH = 50;

export async function saveMarketingEmail(ctx: ServiceContext, actor: Actor, input: z.infer<typeof marketingEmailInputSchema>, id?: string, madeId?: string) {
  requirePermission(actor, 'marketing:work');
  await need(ctx.store.get(COLLECTIONS.campaigns, input.campaignId), 'Campaign');
  const segment = input.segment.kind === 'ALL_OPTED_IN' ? { kind: input.segment.kind, listingType: null, locationSlug: null } : input.segment;
  const now = ctx.now().toISOString();
  return ctx.store.transaction(async (tx) => {
    const before = id ? await need(tx.get<MarketingEmail>(COLLECTIONS.marketingEmails, id), 'Email') : null;
    const existing = madeId ? await tx.get<MarketingEmail>(COLLECTIONS.marketingEmails, madeId) : null;
    if (existing) return existing;
    if (before) assertDraft(before.status);
    const fields = { campaignId: input.campaignId, subject: input.subject, body: input.body, segment };
    const email: MarketingEmail = before
      ? { ...before, ...fields, updatedAt: now }
      : { id: madeId ?? newId('eml'), ...fields, status: 'DRAFT', authorUid: actor.uid, approvedBy: null, reviewNote: null, cursor: null, submitted: 0, failed: 0, unsubscribed: 0, createdAt: now, updatedAt: now, sentAt: null };
    tx.set(COLLECTIONS.marketingEmails, email.id, email);
    auditTx(tx, auditEntry(ctx, actor, before ? 'marketing_email.updated' : 'marketing_email.created', { kind: 'marketing_email', id: email.id }, { after: { subject: email.subject, segment } }));
    return email;
  });
}

export async function actOnMarketingEmail(ctx: ServiceContext, actor: Actor, id: string, input: z.infer<typeof marketingEmailActionSchema>) {
  requirePermission(actor, 'marketing:work');
  if (input.action === 'SEND' && !ctx.integrations.email) throw new DomainError('INTEGRATION_UNAVAILABLE', 'No email provider is configured, so nothing can be sent');
  const events: DomainEvent[] = [];
  const result = await ctx.store.transaction(async (tx) => {
    const e = await need(tx.get<MarketingEmail>(COLLECTIONS.marketingEmails, id), 'Email');
    const campaign = await need(tx.get<Campaign>(COLLECTIONS.campaigns, e.campaignId), 'Campaign');
    const to = ({ SUBMIT: 'IN_REVIEW', APPROVE: 'APPROVED', RETURN: 'DRAFT', SEND: 'SENDING', CANCEL: 'CANCELLED' } as const)[input.action];
    assertTransition('Email', EMAIL_TRANSITIONS, e.status, to);
    if (input.action === 'APPROVE') {
      assertReviewer(actor, e.authorUid);
      const [problem] = contentBlockers(`${e.subject}\n${e.body}`);
      if (problem) throw new DomainError('INVALID_TRANSITION', `This cannot be approved yet. ${problem}`);
    }
    if (input.action === 'RETURN' || input.action === 'SEND') requirePermission(actor, 'marketing:approve');
    if (input.action === 'SEND' && campaign.status !== 'ACTIVE') throw new DomainError('INVALID_TRANSITION', 'Activate the campaign before sending its emails');
    const next: MarketingEmail = { ...e, status: to, updatedAt: ctx.now().toISOString(), approvedBy: input.action === 'APPROVE' ? actor.uid : to === 'DRAFT' ? null : e.approvedBy, reviewNote: input.action === 'RETURN' ? input.note : input.action === 'SUBMIT' ? null : e.reviewNote };
    tx.set(COLLECTIONS.marketingEmails, id, next);
    if (input.action === 'SUBMIT') reviewRequested(ctx, tx, actor, 'marketing_email', id, e.subject, `/marketing/campaigns/${e.campaignId}`, events);
    auditTx(tx, auditEntry(ctx, actor, `marketing_email.${input.action.toLowerCase()}`, { kind: 'marketing_email', id }, { before: { status: e.status }, after: { status: to } }));
    return next;
  });
  await dispatchEvents(ctx, events);
  return result;
}

async function inSegment(ctx: ServiceContext, uid: string, s: MarketingEmail['segment']) {
  if (s.kind === 'ALL_OPTED_IN') return true;
  const searches = await ctx.store.query<SavedSearch>(COLLECTIONS.savedSearches, { where: [['uid', '==', uid]], limit: 20 });
  return searches.some((x) => (!s.listingType || !x.query.listingType || x.query.listingType === s.listingType) && (!s.locationSlug || x.query.location === s.locationSlug));
}

/**
 * Cron: send the next batch of each approved email. Only active users with the marketing preference on are read, at the
 * moment of sending. A delivery record is created first and its id is the provider idempotency key, so a crash or a second
 * run never emails anyone twice.
 */
export async function sendMarketingEmails(ctx: ServiceContext) {
  const gateway = ctx.integrations.email;
  if (!gateway) return 0;
  const sending = await ctx.store.query<MarketingEmail>(COLLECTIONS.marketingEmails, { where: [['status', '==', 'SENDING']], limit: 5 });
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  let handled = 0;
  for (const e of sending) {
    const campaign = await ctx.store.get<Campaign>(COLLECTIONS.campaigns, e.campaignId);
    if (campaign?.status !== 'ACTIVE') continue; // pausing the campaign pauses its email
    const users = await ctx.store.query<UserProfile>(COLLECTIONS.users, { where: [['status', '==', 'ACTIVE'], ['notificationPreferences.marketing', '==', true], ...(e.cursor ? [['uid', '>', e.cursor] as [string, '>', string]] : [])], orderBy: [['uid', 'asc']], limit: BATCH });
    for (const u of users) {
      if (!(await inSegment(ctx, u.uid, e.segment))) continue;
      const id = `${e.id}_${u.uid}`;
      let d = await ctx.store.get<MarketingDelivery>(COLLECTIONS.marketingDeliveries, id);
      if (d && d.status !== 'PENDING') continue;
      if (!d) {
        d = { id, emailId: e.id, uid: u.uid, status: 'PENDING', reason: null, providerMessageId: null, unsubscribeToken: randomBytes(24).toString('base64url'), unsubscribedAt: null, at: ctx.now().toISOString() };
        try { await ctx.store.create(COLLECTIONS.marketingDeliveries, id, d); } catch (err) { if (err instanceof DomainError && err.code === 'CONFLICT') continue; throw err; }
      }
      const unsubscribe = `${site}/unsubscribe?token=${d.unsubscribeToken}`;
      const patch = await gateway.send({
        to: u.email, subject: e.subject, idempotencyKey: id,
        text: `${e.body}\n\n${site}${trackedPath(campaign, 'EMAIL', { content: e.id })}\n\n—\nYou receive this because you chose to hear from Dwell East. Unsubscribe: ${unsubscribe}`,
        headers: { 'List-Unsubscribe': `<${site}/api/v1/marketing/unsubscribe?token=${d.unsubscribeToken}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      }).then((r) => ({ status: 'SUBMITTED', providerMessageId: r.messageId }), (err: Error) => ({ status: 'FAILED', reason: err.message.slice(0, 300) }));
      await ctx.store.update(COLLECTIONS.marketingDeliveries, id, patch);
      handled++;
    }
    const count = (status: string) => ctx.store.count(COLLECTIONS.marketingDeliveries, [['emailId', '==', e.id], ['status', '==', status]]);
    const [submitted, failed] = await Promise.all([count('SUBMITTED'), count('FAILED')]);
    await ctx.store.transaction(async (tx) => {
      const cur = await tx.get<MarketingEmail>(COLLECTIONS.marketingEmails, e.id);
      if (!cur) return;
      const now = ctx.now().toISOString();
      const done = users.length < BATCH && cur.status === 'SENDING';
      tx.update(COLLECTIONS.marketingEmails, e.id, { cursor: users.at(-1)?.uid ?? cur.cursor, submitted, failed, updatedAt: now, ...(done ? { status: 'SENT', sentAt: now } : {}) });
    });
  }
  return handled;
}

/** The token is random and unguessable, and works without signing in. Always answers the same way. */
export async function unsubscribe(ctx: ServiceContext, token: string) {
  const [d] = token.length >= 20 ? await ctx.store.query<MarketingDelivery>(COLLECTIONS.marketingDeliveries, { where: [['unsubscribeToken', '==', token]], limit: 1 }) : [];
  if (!d) throw new DomainError('NOT_FOUND', 'This link is not valid. Sign in and turn off marketing messages in your settings.');
  if (d.unsubscribedAt) return { ok: true as const };
  const events: DomainEvent[] = [];
  await ctx.store.transaction(async (tx) => {
    const [u, e] = [await tx.get<UserProfile>(COLLECTIONS.users, d.uid), await tx.get<MarketingEmail>(COLLECTIONS.marketingEmails, d.emailId)];
    const now = ctx.now().toISOString();
    if (u) tx.update(COLLECTIONS.users, d.uid, { notificationPreferences: { ...u.notificationPreferences, marketing: false }, updatedAt: now });
    if (u?.notificationPreferences.marketing) recordMarketingConsentTx(tx, ctx, d.uid, false, 'UNSUBSCRIBE_LINK', events);
    if (e) tx.update(COLLECTIONS.marketingEmails, e.id, { unsubscribed: e.unsubscribed + 1 });
    tx.update(COLLECTIONS.marketingDeliveries, d.id, { unsubscribedAt: now });
  });
  await dispatchEvents(ctx, events);
  return { ok: true as const };
}

// ---------------- Reporting ----------------
const reachedAny = (l: Lead, stages: readonly string[]) => (l.reachedStages ?? [l.stage]).some((s) => stages.includes(s));

/** Approved and paid commission on these leads. Pending commission is not revenue. */
async function revenueFor(ctx: ServiceContext, leads: Lead[]) {
  const ids = leads.filter((l) => l.stage === 'CONVERTED').map((l) => `com_${l.id}`);
  const rows: Commission[] = [];
  for (let i = 0; i < ids.length; i += 200) rows.push(...(await ctx.store.getMany<Commission>(COLLECTIONS.commissions, ids.slice(i, i + 200))));
  return new Map(rows.filter((c) => c.status === 'APPROVED' || c.status === 'PAID').map((c) => [c.leadId, c.amountMinor]));
}

function summarise(leads: Lead[], spend: CampaignSpend[], revenue: Map<string, number>, opportunities: SourcingOpportunity[]) {
  const spendMinor = spend.reduce((s, x) => s + x.amountMinor, 0);
  const qualified = leads.filter((l) => reachedAny(l, QUALIFIED_STAGES)).length;
  const converted = leads.filter((l) => l.stage === 'CONVERTED').length;
  const revenueMinor = leads.reduce((s, l) => s + (revenue.get(l.id) ?? 0), 0);
  // No recorded spend means the cost is unknown, so it is null rather than free.
  const per = (n: number) => (spendMinor > 0 && n > 0 ? Math.round(spendMinor / n) : null);
  return {
    leads: leads.length, qualified, viewings: leads.filter((l) => reachedAny(l, ['VIEWING_REQUESTED', 'VIEWING_SCHEDULED', 'VIEWING_COMPLETED'])).length, converted, ownerOpportunities: opportunities.length,
    spendMinor, revenueMinor, costPerLeadMinor: per(leads.length), costPerQualifiedLeadMinor: per(qualified), costPerCustomerMinor: per(converted),
    returnOnSpend: spendMinor > 0 && revenueMinor > 0 ? revenueMinor / spendMinor : null,
  };
}

/** Leads created in the period and what became of them. Website data only: no advertising account is connected. */
export async function marketingReport(ctx: ServiceContext, actor: Actor, q: { from: string; to: string }) {
  requirePermission(actor, 'marketing:report');
  const from = new Date(`${q.from}T00:00:00+03:00`).toISOString();
  const to = new Date(new Date(`${q.to}T00:00:00+03:00`).getTime() + 86400_000).toISOString();
  if (from >= to) throw new DomainError('VALIDATION_FAILED', 'Choose a valid period');
  const LIMIT = 10_000;
  const period = { where: [['createdAt', '>=', from], ['createdAt', '<', to]] as [string, '>=' | '<', string][], orderBy: [['createdAt', 'desc']] as [string, 'desc'][], limit: LIMIT };
  const [published, finished, leads, opportunities, spend, campaigns] = await Promise.all([
    ctx.store.query<MarketingPost>(COLLECTIONS.marketingPosts, { where: [['publishedAt', '>=', from], ['publishedAt', '<', to]], orderBy: [['publishedAt', 'desc']], limit: LIMIT }),
    ctx.store.query<MarketingTask>(COLLECTIONS.marketingTasks, { where: [['completedAt', '>=', from], ['completedAt', '<', to]], orderBy: [['completedAt', 'desc']], limit: LIMIT }),
    ctx.store.query<Lead>(COLLECTIONS.leads, period),
    ctx.store.query<SourcingOpportunity>(COLLECTIONS.sourcingOpportunities, period),
    ctx.store.query<CampaignSpend>(COLLECTIONS.campaignSpend, { where: [['spentOn', '>=', q.from], ['spentOn', '<=', q.to]], orderBy: [['spentOn', 'desc']], limit: LIMIT }),
    ctx.store.query<Campaign>(COLLECTIONS.campaigns, { orderBy: [['updatedAt', 'desc']], limit: 300 }),
  ]);
  const revenue = await revenueFor(ctx, leads);
  const waits = (ls: Lead[]) => ls.flatMap((l) => (l.firstContactAt ? [(Date.parse(l.firstContactAt) - Date.parse(l.createdAt)) / 3600_000] : [])).sort((a, b) => a - b);
  const median = (n: number[]) => (n.length ? Math.round(((n[(n.length - 1) >> 1]! + n[n.length >> 1]!) / 2) * 10) / 10 : null);
  const tally = (keys: string[]) => [...keys.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>())].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
  const people = [...new Set([...published.map((p) => p.assigneeUid), ...finished.flatMap((t) => (t.assigneeUid ? [t.assigneeUid] : []))])];
  const names = new Map((await ctx.store.getMany<UserProfile>(COLLECTIONS.users, people)).map((u) => [u.uid, u.displayName]));
  const contacted = waits(leads);
  const group = (key: (l: Lead) => string) => {
    const m = new Map<string, Lead[]>();
    for (const l of leads) m.set(key(l), [...(m.get(key(l)) ?? []), l]);
    return [...m].map(([k, ls]) => ({ key: k, leads: ls.length, qualified: ls.filter((l) => reachedAny(l, QUALIFIED_STAGES)).length, viewings: ls.filter((l) => reachedAny(l, ['VIEWING_REQUESTED', 'VIEWING_SCHEDULED', 'VIEWING_COMPLETED'])).length, converted: ls.filter((l) => l.stage === 'CONVERTED').length, hoursToContact: median(waits(ls)) })).sort((a, b) => b.leads - a.leads);
  };
  return {
    from: q.from, to: q.to, truncated: [leads, opportunities, spend].some((r) => r.length === LIMIT),
    totals: summarise(leads, spend, revenue, opportunities.filter((o) => o.campaignId)),
    byAcquisition: group((l) => acquisitionType(l.attribution) as AcquisitionType), bySource: group((l) => l.source), byNiche: group((l) => l.niche ?? 'UNCLASSIFIED'),
    lostReasons: tally(leads.flatMap((l) => (l.stage === 'LOST' ? [l.lostReason ?? 'OTHER'] : []))), response: { contacted: contacted.length, medianHours: median(contacted) },
    published: tally(published.map((p) => p.platform)),
    team: people.map((uid) => ({ name: names.get(uid) ?? 'Former user', postsPublished: published.filter((p) => p.assigneeUid === uid).length, tasksFinished: finished.filter((t) => t.assigneeUid === uid).length, tasksOnTime: finished.filter((t) => t.assigneeUid === uid && t.completedAt! <= t.dueAt).length })),
    campaigns: campaigns.map((c) => ({ id: c.id, name: c.name, status: c.status, budgetMinor: c.budgetMinor, ...summarise(leads.filter((l) => l.campaignId === c.id), spend.filter((s) => s.campaignId === c.id), revenue, opportunities.filter((o) => o.campaignId === c.id)) }))
      .filter((c) => c.status !== 'ARCHIVED' || c.leads || c.spendMinor),
  };
}
