import { DomainError, SLOT_HOLDING_STATUSES, type Actor, type Agent, type CrmActivity, type Enquiry, type Favourite, type Lead, type Notification, type Payment, type SavedSearch, type SourcingOpportunity, type SupportTicket, type UserProfile, type Viewing } from '@dwell-east/domain';
import { requirePermission } from '@dwell-east/permissions';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Where } from '../store/types';
import { audit, auditEntry } from './audit';

export async function listErasureRequests(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'user:manage');
  const users = await ctx.store.query<UserProfile>(COLLECTIONS.users, { where: [['status', '==', 'DELETION_REQUESTED']], orderBy: [['updatedAt', 'asc']], limit: 200 });
  return Promise.all(users.map(async (u) => ({ uid: u.uid, email: u.email, name: u.displayName, roles: u.roles, requestedAt: u.updatedAt, blockers: await erasureBlockers(ctx, u) })));
}

/** Work that has to be finished first, because erasing it would strand another person or money. */
async function erasureBlockers(ctx: ServiceContext, u: UserProfile): Promise<string[]> {
  const out: string[] = [];
  const now = ctx.now().toISOString();
  const [viewings, payments, agent] = await Promise.all([
    ctx.store.query<Viewing>(COLLECTIONS.viewings, { where: [['customerUid', '==', u.uid]], orderBy: [['startsAt', 'desc']], limit: 100 }),
    ctx.store.query<Payment>(COLLECTIONS.payments, { where: [['customerUid', '==', u.uid]], orderBy: [['initiatedAt', 'desc']], limit: 100 }),
    u.agentId ? ctx.store.get<Agent>(COLLECTIONS.agents, u.agentId) : null,
  ]);
  if (viewings.some((v) => v.startsAt > now && SLOT_HOLDING_STATUSES.includes(v.status))) out.push('Has an upcoming viewing: cancel it first');
  if (payments.some((p) => !['SUCCESSFUL', 'FAILED', 'CANCELLED', 'EXPIRED', 'REVERSED'].includes(p.status))) out.push('Has a payment that is not settled');
  if (agent?.active) out.push('Is an active agent: hand over listings and leads, then deactivate the agent');
  if (u.roles.some((r) => r !== 'CUSTOMER' && r !== 'AGENT')) out.push('Has a staff role: remove it first');
  return out;
}

/** Process every matching document in pages until none are left. `fn` must make the document stop matching. */
async function drain<T extends { id: string }>(ctx: ServiceContext, collection: string, where: Where[], fn: (row: T) => Promise<void>) {
  let n = 0;
  for (let page = 0; page < 50; page++) {
    const rows = await ctx.store.query<T>(collection, { where, limit: 200 });
    if (!rows.length) return n;
    for (const r of rows) await fn(r);
    n += rows.length;
  }
  throw new DomainError('CONFLICT', 'There is more data to erase. Run this again to finish.');
}

/**
 * Erase a customer's personal data after a reviewed request. Safe to re-run: the profile is changed last, so a failure
 * part-way leaves the request open. Payment records (including the paying number) are kept for financial retention.
 */
export async function eraseAccount(ctx: ServiceContext, actor: Actor, uid: string) {
  requirePermission(actor, 'user:manage');
  if (uid === actor.uid) throw new DomainError('FORBIDDEN', 'Another administrator must process your request');
  const u = await ctx.store.get<UserProfile>(COLLECTIONS.users, uid);
  if (!u || u.status !== 'DELETION_REQUESTED') throw new DomainError('NOT_FOUND', 'No open deletion request for this account');
  const blockers = await erasureBlockers(ctx, u);
  if (blockers.length) throw new DomainError('CONFLICT', blockers.join('. '));

  const S = ctx.store;
  const NAME = 'Erased customer';
  const contact = { name: NAME, email: null, phone: null };
  const deletedRecords = { favourites: 0, savedSearches: 0, notifications: 0, pushTokens: 0 };
  deletedRecords.favourites = await drain<Favourite>(ctx, COLLECTIONS.favourites, [['uid', '==', uid]], (r) => S.delete(COLLECTIONS.favourites, r.id));
  deletedRecords.savedSearches = await drain<SavedSearch>(ctx, COLLECTIONS.savedSearches, [['uid', '==', uid]], (r) => S.delete(COLLECTIONS.savedSearches, r.id));
  deletedRecords.notifications = await drain<Notification>(ctx, COLLECTIONS.notifications, [['recipientUid', '==', uid]], (r) => S.delete(COLLECTIONS.notifications, r.id));
  deletedRecords.pushTokens = await drain<{ id: string }>(ctx, COLLECTIONS.pushTokens, [['uid', '==', uid]], (r) => S.delete(COLLECTIONS.pushTokens, r.id));

  // Business records stay for the agency's history, without anything that identifies the person. Matching on the verified
  // email as well covers what they sent before they had an account.
  const both = async <T extends { id: string }>(collection: string, uidField: string, emailField: string, fn: (row: T) => Promise<void>) =>
    (await drain<T>(ctx, collection, [[uidField, '==', uid]], fn)) + (await drain<T>(ctx, collection, [[emailField, '==', u.email]], fn));
  const enquiries = await both<Enquiry>(COLLECTIONS.enquiries, 'customerUid', 'email', (r) => S.update(COLLECTIONS.enquiries, r.id, { ...contact, customerUid: null, message: '[erased]' }));
  const viewings = await both<Viewing>(COLLECTIONS.viewings, 'customerUid', 'customerEmail', (r) => S.update(COLLECTIONS.viewings, r.id, { customerUid: null, customerName: NAME, customerPhone: null, customerEmail: null, outcomeNotes: null }));
  const leads = await both<Lead>(COLLECTIONS.leads, 'customerUid', 'email', async (l) => {
    // Free text can contain anything the customer said, so it goes too; the type and time of each contact remain.
    const acts = await S.query<CrmActivity>(COLLECTIONS.crmActivities, { where: [['leadId', '==', l.id]], limit: 2000 });
    const system = ['STAGE_CHANGE', 'ASSIGNMENT', 'VIEWING', 'ENQUIRY'];
    for (const a of acts) if (a.body || !system.includes(a.type)) await S.update(COLLECTIONS.crmActivities, a.id, { body: null, summary: system.includes(a.type) ? a.summary : '[erased]' });
    await S.update(COLLECTIONS.leads, l.id, { ...contact, customerUid: null, dedupKey: null });
  });
  const tickets = await both<SupportTicket>(COLLECTIONS.supportTickets, 'uid', 'email', (t) => S.update(COLLECTIONS.supportTickets, t.id, { uid: null, email: 'erased@invalid', subject: '[erased]', message: '[erased]', replies: [], notes: [], status: 'CLOSED' }));
  const offers = await both<SourcingOpportunity>(COLLECTIONS.sourcingOpportunities, 'sourcedBy', 'contact.email', async (o) => {
    for (const d of o.documents) await ctx.blobs?.delete(d.storagePath);
    await S.update(COLLECTIONS.sourcingOpportunities, o.id, { sourcedBy: o.sourcedBy === uid ? 'erased' : o.sourcedBy, contact: { ...o.contact, ...contact }, notes: null, dedupKeys: [], documents: [] });
  });

  const identity = ctx.deleteIdentity ? (await ctx.deleteIdentity(uid), 'DELETED') : 'NOT_CONFIGURED';
  const now = ctx.now().toISOString();
  await S.set<UserProfile>(COLLECTIONS.users, uid, {
    uid, email: `${uid}@erased.invalid`, displayName: NAME, phone: null, roles: ['CUSTOMER'], agencyId: null, agentId: null, status: 'DELETED',
    notificationPreferences: { IN_APP: false, EMAIL: false, WHATSAPP: false, PUSH: false, marketing: false }, whatsappOptIn: { granted: false, at: null }, consents: null, createdAt: u.createdAt, updatedAt: now,
  });
  const result = { ...deletedRecords, enquiries, viewings, leads, tickets, offers, identity };
  await audit(ctx, auditEntry(ctx, actor, 'user.erased', { kind: 'user', id: uid }, { after: result }));
  return result;
}

/** The customer changed their mind, or the request was made in error. */
export async function declineErasure(ctx: ServiceContext, actor: Actor, uid: string, reason: string) {
  requirePermission(actor, 'user:manage');
  await ctx.store.transaction(async (tx) => {
    const u = await tx.get<UserProfile>(COLLECTIONS.users, uid);
    if (!u || u.status !== 'DELETION_REQUESTED') throw new DomainError('NOT_FOUND', 'No open deletion request for this account');
    tx.update(COLLECTIONS.users, uid, { status: 'ACTIVE', updatedAt: ctx.now().toISOString() });
    const e = auditEntry(ctx, actor, 'user.deletion_declined', { kind: 'user', id: uid }, { after: { reason } });
    tx.create(COLLECTIONS.auditLogs, e.id, e);
  });
  return { ok: true as const };
}
