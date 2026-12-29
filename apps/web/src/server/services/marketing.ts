import { randomBytes } from 'node:crypto';
import {
  CAMPAIGN_TRANSITIONS, DomainError, EMAIL_TRANSITIONS, POST_TRANSITIONS, QUALIFIED_STAGES, acquisitionType, assertTransition, isPlatformUrl, trackedPath,
  type AcquisitionType, type Actor, type Campaign, type CampaignSpend, type Commission, type DomainEvent, type Lead, type MarketingDelivery, type MarketingEmail,
  type MarketingPost, type SavedSearch, type SourcingOpportunity, type UserProfile,
} from '@dwell-east/domain';
import { hasPermission, requirePermission, ROLE_PERMISSIONS } from '@dwell-east/permissions';
import type { campaignActionSchema, campaignInputSchema, campaignSpendSchema, marketingEmailActionSchema, marketingEmailInputSchema, postActionSchema, postInputSchema, z } from '@dwell-east/validation';
import { newId, toMinorUnits } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Tx } from '../store/types';
import { auditEntry, auditTx } from './audit';
import { campaignIdFor } from './attribution';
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
const campaignFields = (i: CampaignInput) => ({ name: i.name, objective: i.objective, channels: [...new Set(i.channels)], audience: i.audience, budgetMinor: toMinorUnits(i.budget), startsOn: i.startsOn, endsOn: i.endsOn, landingPath: i.landingPath });

export async function createCampaign(ctx: ServiceContext, actor: Actor, input: CampaignInput) {
  requirePermission(actor, 'marketing:work');
  const now = ctx.now().toISOString();
  const c: Campaign = { id: campaignIdFor(input.code), code: input.code, ...campaignFields(input), status: 'DRAFT', ownerUid: actor.uid, approvedBy: null, reviewNote: null, createdAt: now, updatedAt: now };
  await ctx.store.transaction(async (tx) => {
    if (await tx.get(COLLECTIONS.campaigns, c.id)) throw new DomainError('CONFLICT', 'That tracking code is already used');
    tx.create(COLLECTIONS.campaigns, c.id, c);
    auditTx(tx, auditEntry(ctx, actor, 'campaign.created', { kind: 'campaign', id: c.id }, { after: c }));
  });
  return c;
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
    const next: Campaign = { ...c, status: to, updatedAt: ctx.now().toISOString(), approvedBy: input.action === 'APPROVE' ? actor.uid : to === 'DRAFT' ? null : c.approvedBy, reviewNote: input.action === 'RETURN' ? input.note : input.action === 'SUBMIT' ? null : c.reviewNote };
    tx.set(COLLECTIONS.campaigns, id, next);
    if (input.action === 'SUBMIT') reviewRequested(ctx, tx, actor, 'campaign', id, c.name, `/marketing/campaigns/${id}`, events);
    auditTx(tx, auditEntry(ctx, actor, `campaign.${input.action.toLowerCase()}`, { kind: 'campaign', id }, { before: { status: c.status }, after: { status: to } }));
    return next;
  });
  await dispatchEvents(ctx, events);
  return result;
}

export async function listCampaigns(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'marketing:report');
  return ctx.store.query<Campaign>(COLLECTIONS.campaigns, { orderBy: [['updatedAt', 'desc']], limit: 300 });
}

export async function getCampaign(ctx: ServiceContext, actor: Actor, id: string) {
  requirePermission(actor, 'marketing:report');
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
export async function savePost(ctx: ServiceContext, actor: Actor, input: z.infer<typeof postInputSchema>, id?: string) {
  requirePermission(actor, 'marketing:work');
  if (input.campaignId) await need(ctx.store.get(COLLECTIONS.campaigns, input.campaignId), 'Campaign');
  const assigneeUid = input.assigneeUid ?? actor.uid;
  const assignee = await ctx.store.get<UserProfile>(COLLECTIONS.users, assigneeUid);
  if (!assignee || assignee.status !== 'ACTIVE' || !assignee.roles.some((r) => ROLE_PERMISSIONS[r].has('marketing:work'))) throw new DomainError('VALIDATION_FAILED', 'Choose an active member of the marketing team');
  const now = ctx.now().toISOString();
  const fields = { campaignId: input.campaignId, platform: input.platform, title: input.title, text: input.text, linkPath: input.linkPath, scheduledFor: new Date(input.scheduledFor).toISOString(), assigneeUid };
  return ctx.store.transaction(async (tx) => {
    const before = id ? await need(tx.get<MarketingPost>(COLLECTIONS.marketingPosts, id), 'Post') : null;
    if (before) assertDraft(before.status);
    const post: MarketingPost = before
      ? { ...before, ...fields, dueNotifiedAt: null, updatedAt: now }
      : { id: newId('pst'), ...fields, status: 'DRAFT', authorUid: actor.uid, approvedBy: null, reviewNote: null, publishedUrl: null, publishedAt: null, dueNotifiedAt: null, createdAt: now, updatedAt: now };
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
    const to = ({ SUBMIT: 'IN_REVIEW', APPROVE: 'APPROVED', RETURN: 'DRAFT', MARK_PUBLISHED: 'PUBLISHED', MARK_FAILED: 'FAILED', RETRY: 'APPROVED', CANCEL: 'CANCELLED' } as const)[input.action];
    // RETRY and APPROVE both lead to APPROVED; keep them on their own paths so RETRY cannot stand in for a review.
    if (input.action === 'RETRY' && p.status !== 'FAILED') throw new DomainError('INVALID_TRANSITION', 'Only a failed post can be retried');
    if (input.action === 'APPROVE' && p.status !== 'IN_REVIEW') throw new DomainError('INVALID_TRANSITION', 'Only a post in review can be approved');
    assertTransition('Post', POST_TRANSITIONS, p.status, to);
    if (input.action === 'APPROVE') assertReviewer(actor, p.authorUid);
    if (input.action === 'RETURN') requirePermission(actor, 'marketing:approve');
    const now = ctx.now().toISOString();
    if (input.action === 'MARK_PUBLISHED') {
      if (!isPlatformUrl(p.platform, input.url)) throw new DomainError('VALIDATION_FAILED', `Paste the live link to the post on ${p.platform.charAt(0)}${p.platform.slice(1).toLowerCase()}`);
      if (campaign && campaign.status !== 'ACTIVE') throw new DomainError('INVALID_TRANSITION', 'Activate the campaign before publishing its posts');
    }
    const next: MarketingPost = {
      ...p, status: to, updatedAt: now,
      approvedBy: input.action === 'APPROVE' ? actor.uid : to === 'DRAFT' ? null : p.approvedBy,
      reviewNote: 'note' in input ? input.note : input.action === 'SUBMIT' || input.action === 'RETRY' ? null : p.reviewNote,
      publishedUrl: input.action === 'MARK_PUBLISHED' ? input.url : p.publishedUrl, publishedAt: input.action === 'MARK_PUBLISHED' ? now : p.publishedAt,
    };
    tx.set(COLLECTIONS.marketingPosts, id, next);
    if (input.action === 'SUBMIT') reviewRequested(ctx, tx, actor, 'marketing_post', id, p.title, '/marketing/calendar', events);
    auditTx(tx, auditEntry(ctx, actor, `post.${input.action.toLowerCase()}`, { kind: 'marketing_post', id }, { before: { status: p.status }, after: { status: to, publishedUrl: next.publishedUrl } }));
    return next;
  });
  await dispatchEvents(ctx, events);
  return result;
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

/** Cron: remind the assignee when an approved post is due. Nothing is posted automatically: no platform API is connected. */
export async function notifyDuePosts(ctx: ServiceContext) {
  const now = ctx.now().toISOString();
  const due = await ctx.store.query<MarketingPost>(COLLECTIONS.marketingPosts, { where: [['status', '==', 'APPROVED'], ['scheduledFor', '<=', now]], orderBy: [['scheduledFor', 'desc']], limit: 200 });
  const events: DomainEvent[] = [];
  for (const d of due) {
    if (d.dueNotifiedAt) continue;
    await ctx.store.transaction(async (tx) => {
      const p = await tx.get<MarketingPost>(COLLECTIONS.marketingPosts, d.id);
      if (!p || p.status !== 'APPROVED' || p.dueNotifiedAt || p.scheduledFor > now) return;
      tx.update(COLLECTIONS.marketingPosts, p.id, { dueNotifiedAt: now });
      const ev = makeEvent(ctx, 'marketing.post_due', 'system', { kind: 'marketing_post', id: p.id }, { uid: p.assigneeUid, name: p.title });
      recordEventTx(tx, ev);
      events.push(ev);
    });
  }
  await dispatchEvents(ctx, events);
  return events.length;
}

// ---------------- Marketing email ----------------
const BATCH = 50;

export async function saveMarketingEmail(ctx: ServiceContext, actor: Actor, input: z.infer<typeof marketingEmailInputSchema>, id?: string) {
  requirePermission(actor, 'marketing:work');
  await need(ctx.store.get(COLLECTIONS.campaigns, input.campaignId), 'Campaign');
  const segment = input.segment.kind === 'ALL_OPTED_IN' ? { kind: input.segment.kind, listingType: null, locationSlug: null } : input.segment;
  const now = ctx.now().toISOString();
  return ctx.store.transaction(async (tx) => {
    const before = id ? await need(tx.get<MarketingEmail>(COLLECTIONS.marketingEmails, id), 'Email') : null;
    if (before) assertDraft(before.status);
    const fields = { campaignId: input.campaignId, subject: input.subject, body: input.body, segment };
    const email: MarketingEmail = before
      ? { ...before, ...fields, updatedAt: now }
      : { id: newId('eml'), ...fields, status: 'DRAFT', authorUid: actor.uid, approvedBy: null, reviewNote: null, cursor: null, submitted: 0, failed: 0, unsubscribed: 0, createdAt: now, updatedAt: now, sentAt: null };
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
    if (input.action === 'APPROVE') assertReviewer(actor, e.authorUid);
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
  await ctx.store.transaction(async (tx) => {
    const [u, e] = [await tx.get<UserProfile>(COLLECTIONS.users, d.uid), await tx.get<MarketingEmail>(COLLECTIONS.marketingEmails, d.emailId)];
    const now = ctx.now().toISOString();
    if (u) tx.update(COLLECTIONS.users, d.uid, { notificationPreferences: { ...u.notificationPreferences, marketing: false }, updatedAt: now });
    if (e) tx.update(COLLECTIONS.marketingEmails, e.id, { unsubscribed: e.unsubscribed + 1 });
    tx.update(COLLECTIONS.marketingDeliveries, d.id, { unsubscribedAt: now });
  });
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
  const [leads, opportunities, spend, campaigns] = await Promise.all([
    ctx.store.query<Lead>(COLLECTIONS.leads, period),
    ctx.store.query<SourcingOpportunity>(COLLECTIONS.sourcingOpportunities, period),
    ctx.store.query<CampaignSpend>(COLLECTIONS.campaignSpend, { where: [['spentOn', '>=', q.from], ['spentOn', '<=', q.to]], orderBy: [['spentOn', 'desc']], limit: LIMIT }),
    ctx.store.query<Campaign>(COLLECTIONS.campaigns, { orderBy: [['updatedAt', 'desc']], limit: 300 }),
  ]);
  const revenue = await revenueFor(ctx, leads);
  const group = (key: (l: Lead) => string) => {
    const m = new Map<string, Lead[]>();
    for (const l of leads) m.set(key(l), [...(m.get(key(l)) ?? []), l]);
    return [...m].map(([k, ls]) => ({ key: k, leads: ls.length, qualified: ls.filter((l) => reachedAny(l, QUALIFIED_STAGES)).length, converted: ls.filter((l) => l.stage === 'CONVERTED').length })).sort((a, b) => b.leads - a.leads);
  };
  return {
    from: q.from, to: q.to, truncated: [leads, opportunities, spend].some((r) => r.length === LIMIT),
    totals: summarise(leads, spend, revenue, opportunities.filter((o) => o.campaignId)),
    byAcquisition: group((l) => acquisitionType(l.attribution) as AcquisitionType), bySource: group((l) => l.source),
    campaigns: campaigns.map((c) => ({ id: c.id, name: c.name, status: c.status, budgetMinor: c.budgetMinor, ...summarise(leads.filter((l) => l.campaignId === c.id), spend.filter((s) => s.campaignId === c.id), revenue, opportunities.filter((o) => o.campaignId === c.id)) }))
      .filter((c) => c.status !== 'ARCHIVED' || c.leads || c.spendMinor),
  };
}
