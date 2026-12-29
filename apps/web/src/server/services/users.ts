import { DomainError, type Actor, type Favourite, type UserProfile, type Lead, type Viewing, type Payment, type Notification, type Property, type CrmActivity, type DomainEvent } from '@dwell-east/domain';
import { grantableRoles, hasPermission, PERMISSIONS, ROLE_PERMISSIONS } from '@dwell-east/permissions';
import type { CustomerEnquiry, CustomerViewing, MeResponse, PaymentStatusView, PublicProperty } from '@dwell-east/contracts';
import type { ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';
import type { VerifiedIdentity } from '../auth';
import { auditEntry, audit } from './audit';
import { recordMarketingConsentTx } from './consent';
import { toPublicProperty } from './properties';
import { makeEvent, recordEventTx, dispatchEvents } from './events';

export const TERMS_VERSION = '2026-12-draft';
export const PRIVACY_VERSION = '2026-12-draft';

function permissionsFor(profile: UserProfile): string[] {
  return PERMISSIONS.filter((p) => profile.roles.some((r) => ROLE_PERMISSIONS[r].has(p)));
}

export async function getMe(ctx: ServiceContext, identity: VerifiedIdentity | null): Promise<MeResponse | null> {
  if (!identity) throw new DomainError('UNAUTHENTICATED', 'Sign in required');
  const profile = await ctx.store.get<UserProfile>(COLLECTIONS.users, identity.uid);
  return profile ? { profile, permissions: permissionsFor(profile) } : null;
}

/** First sign-in completes registration: records consent; every new account starts as CUSTOMER. */
export async function completeRegistration(ctx: ServiceContext, identity: VerifiedIdentity | null, input: { displayName: string; phone?: string; marketingOptIn: boolean }): Promise<MeResponse> {
  if (!identity?.email) throw new DomainError('UNAUTHENTICATED', 'Sign in required');
  if (!identity.emailVerified) throw new DomainError('FORBIDDEN', 'Please verify your email address first');
  const now = ctx.now().toISOString();
  const profile: UserProfile = {
    uid: identity.uid, email: identity.email.toLowerCase(), displayName: input.displayName, phone: input.phone ?? null, roles: ['CUSTOMER'],
    agencyId: null, agentId: null, status: 'ACTIVE',
    notificationPreferences: { IN_APP: true, EMAIL: true, WHATSAPP: false, PUSH: true, marketing: input.marketingOptIn },
    whatsappOptIn: { granted: false, at: null },
    consents: { termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION, acceptedAt: now },
    createdAt: now, updatedAt: now,
  };
  const ev = makeEvent(ctx, 'user.registered', identity.uid, { kind: 'user', id: identity.uid }, {});
  await ctx.store.transaction(async (tx) => {
    const existing = await tx.get<UserProfile>(COLLECTIONS.users, identity.uid);
    if (existing) throw new DomainError('CONFLICT', 'Account already registered');
    tx.create(COLLECTIONS.users, identity.uid, profile);
    if (input.marketingOptIn) recordMarketingConsentTx(tx, ctx, identity.uid, true, 'REGISTRATION', []);
    recordEventTx(tx, ev);
  });
  await dispatchEvents(ctx, [ev]);
  return { profile, permissions: permissionsFor(profile) };
}

export async function updateProfile(ctx: ServiceContext, actor: Actor, input: { displayName?: string; phone?: string | null; notificationPreferences?: Partial<UserProfile['notificationPreferences']>; whatsappOptIn?: boolean }): Promise<MeResponse> {
  const now = ctx.now().toISOString();
  const events: DomainEvent[] = [];
  const updated = await ctx.store.transaction(async (tx) => {
    const p = await tx.get<UserProfile>(COLLECTIONS.users, actor.uid);
    if (!p) throw new DomainError('NOT_FOUND', 'Complete registration first');
    const next: UserProfile = {
      ...p,
      displayName: input.displayName ?? p.displayName,
      phone: input.phone === undefined ? p.phone : input.phone,
      notificationPreferences: { ...p.notificationPreferences, ...input.notificationPreferences },
      whatsappOptIn: input.whatsappOptIn === undefined ? p.whatsappOptIn : { granted: input.whatsappOptIn, at: now },
      updatedAt: now,
    };
    if (!next.whatsappOptIn.granted) next.notificationPreferences.WHATSAPP = false;
    else if (input.whatsappOptIn === true && input.notificationPreferences?.WHATSAPP === undefined) next.notificationPreferences.WHATSAPP = true;
    tx.set(COLLECTIONS.users, actor.uid, next);
    if (next.notificationPreferences.marketing !== p.notificationPreferences.marketing) recordMarketingConsentTx(tx, ctx, actor.uid, next.notificationPreferences.marketing, 'SETTINGS', events);
    return next;
  });
  await dispatchEvents(ctx, events);
  return { profile: updated, permissions: permissionsFor(updated) };
}

/** Data Protection Act: deletion is a reviewed request (financial records must be retained per retention policy). */
export async function requestAccountDeletion(ctx: ServiceContext, actor: Actor, reason?: string) {
  await ctx.store.update(COLLECTIONS.users, actor.uid, { status: 'DELETION_REQUESTED', updatedAt: ctx.now().toISOString() });
  await audit(ctx, auditEntry(ctx, actor, 'user.deletion_requested', { kind: 'user', id: actor.uid }, { after: { reason: reason ?? null } }));
  return { status: 'DELETION_REQUESTED' };
}

export async function listFavourites(ctx: ServiceContext, actor: Actor): Promise<PublicProperty[]> {
  const favs = await ctx.store.query<Favourite>(COLLECTIONS.favourites, { where: [['uid', '==', actor.uid]], orderBy: [['createdAt', 'desc']], limit: 200 });
  const props = await ctx.store.getMany<Property>(COLLECTIONS.properties, favs.map((f) => f.propertyId));
  return props.filter((p) => p.status !== 'DRAFT' && p.status !== 'PENDING_REVIEW' && p.status !== 'REJECTED').map(toPublicProperty);
}

export async function addFavourite(ctx: ServiceContext, actor: Actor, propertyId: string) {
  const prop = await ctx.store.get<Property>(COLLECTIONS.properties, propertyId);
  if (!prop || prop.status !== 'AVAILABLE') throw new DomainError('NOT_FOUND', 'Property not available');
  const id = `${actor.uid}_${propertyId}`;
  await ctx.store.set<Favourite>(COLLECTIONS.favourites, id, { id, uid: actor.uid, propertyId, createdAt: ctx.now().toISOString() });
  return { saved: true as const };
}

export async function removeFavourite(ctx: ServiceContext, actor: Actor, propertyId: string) {
  await ctx.store.delete(COLLECTIONS.favourites, `${actor.uid}_${propertyId}`);
  return { saved: false as const };
}

async function propertiesById(ctx: ServiceContext, ids: (string | null)[]) {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  const props = unique.length ? await ctx.store.getMany<Property>(COLLECTIONS.properties, unique) : [];
  return new Map(props.map((p) => [p.id, toPublicProperty(p)]));
}

export async function myEnquiries(ctx: ServiceContext, actor: Actor): Promise<CustomerEnquiry[]> {
  const leads = await ctx.store.query<Lead>(COLLECTIONS.leads, { where: [['customerUid', '==', actor.uid]], orderBy: [['createdAt', 'desc']], limit: 100 });
  const props = await propertiesById(ctx, leads.map((l) => l.primaryPropertyId));
  return leads.map((l) => ({ id: l.id, stage: l.stage, source: l.source, property: l.primaryPropertyId ? (props.get(l.primaryPropertyId) ?? null) : null, createdAt: l.createdAt, lastActivityAt: l.lastActivityAt }));
}

/** Communication history the agent marked customer-visible (plus system messages such as viewing updates). */
export async function myEnquiryDetail(ctx: ServiceContext, actor: Actor, leadId: string) {
  const lead = await ctx.store.get<Lead>(COLLECTIONS.leads, leadId);
  if (!lead || lead.customerUid !== actor.uid) throw new DomainError('NOT_FOUND', 'Enquiry not found');
  const activities = await ctx.store.query<CrmActivity>(COLLECTIONS.crmActivities, { where: [['leadId', '==', leadId], ['customerVisible', '==', true]], orderBy: [['at', 'asc']], limit: 200 });
  const [enquiry] = await myEnquiries(ctx, actor).then((all) => all.filter((e) => e.id === leadId));
  return { enquiry, history: activities.map((a) => ({ id: a.id, type: a.type, summary: a.summary, body: a.body, at: a.at })) };
}

export async function myViewings(ctx: ServiceContext, actor: Actor): Promise<CustomerViewing[]> {
  const vs = await ctx.store.query<Viewing>(COLLECTIONS.viewings, { where: [['customerUid', '==', actor.uid]], orderBy: [['startsAt', 'desc']], limit: 100 });
  const props = await propertiesById(ctx, vs.map((v) => v.propertyId));
  return vs.map((v) => ({ ...v, outcomeNotes: null, property: props.get(v.propertyId) ?? null }));
}

export function paymentView(p: Payment): PaymentStatusView {
  return { paymentId: p.paymentId, status: p.status, amountMinor: p.amountMinor, purpose: p.purpose, propertyId: p.propertyId, mpesaReceiptNumber: p.status === 'SUCCESSFUL' ? p.mpesaReceiptNumber : null, failureReason: p.failureReason, initiatedAt: p.initiatedAt, completedAt: p.completedAt };
}

export async function myPayments(ctx: ServiceContext, actor: Actor) {
  const ps = await ctx.store.query<Payment>(COLLECTIONS.payments, { where: [['customerUid', '==', actor.uid]], orderBy: [['initiatedAt', 'desc']], limit: 100 });
  return ps.map(paymentView);
}

export async function myNotifications(ctx: ServiceContext, actor: Actor) {
  return ctx.store.query<Notification>(COLLECTIONS.notifications, { where: [['recipientUid', '==', actor.uid], ['channel', '==', 'IN_APP']], orderBy: [['createdAt', 'desc']], limit: 50 });
}

export async function markNotificationsRead(ctx: ServiceContext, actor: Actor, ids: string[]) {
  let updated = 0;
  for (const id of ids.slice(0, 100)) {
    const n = await ctx.store.get<Notification>(COLLECTIONS.notifications, id);
    if (n && n.recipientUid === actor.uid && !n.readAt) {
      await ctx.store.update(COLLECTIONS.notifications, id, { readAt: ctx.now().toISOString(), status: 'READ' });
      updated++;
    }
  }
  return { updated };
}

export async function registerPushToken(ctx: ServiceContext, actor: Actor, token: string, platform: 'ios' | 'android') {
  if (!/^ExponentPushToken\[[A-Za-z0-9_\-]+\]$/.test(token)) throw new DomainError('VALIDATION_FAILED', 'Invalid push token');
  const id = token.replace(/[^A-Za-z0-9]/g, '').slice(0, 120);
  await ctx.store.set(COLLECTIONS.pushTokens, id, { id, uid: actor.uid, token, platform, updatedAt: ctx.now().toISOString() });
  return { ok: true as const };
}

/** Admin: role assignment with grant limits enforced by the caller via grantableRoles. */
export async function setUserRoles(ctx: ServiceContext, actor: Actor, uid: string, roles: UserProfile['roles']) {
  if (!hasPermission(actor, 'user:manage')) throw new DomainError('FORBIDDEN', 'Not allowed');
  const allowed = grantableRoles(actor);
  if (roles.some((r) => !allowed.includes(r))) throw new DomainError('FORBIDDEN', 'You cannot grant one or more of these roles');
  if (uid === actor.uid) throw new DomainError('FORBIDDEN', 'You cannot change your own roles');
  const before = await ctx.store.get<UserProfile>(COLLECTIONS.users, uid);
  if (!before) throw new DomainError('NOT_FOUND', 'User not found');
  await ctx.store.update(COLLECTIONS.users, uid, { roles, updatedAt: ctx.now().toISOString() });
  await audit(ctx, auditEntry(ctx, actor, 'user.roles_changed', { kind: 'user', id: uid }, { before: before.roles, after: roles }));
}
