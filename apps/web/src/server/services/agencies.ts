import { createHash, randomBytes } from 'node:crypto';
import { DomainError, type Actor, type Agency, type AgencyInvitation, type Agent, type UserProfile } from '@dwell-east/domain';
import { canManageAgency, requirePermission, isStaff } from '@dwell-east/permissions';
import { newId, slugify } from '@dwell-east/utilities';
import { cacheTags, type ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';
import { auditEntry, auditTx } from './audit';

const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

/** Agency registration → PENDING_APPROVAL; applicant becomes AGENCY_ADMIN only after platform approval. */
export async function applyForAgency(ctx: ServiceContext, actor: Actor, input: { name: string; description: string; email: string; phone: string; registrationNumber?: string }) {
  requirePermission(actor, 'agency:create');
  if (actor.agencyId) throw new DomainError('CONFLICT', 'You already belong to an agency');
  const now = ctx.now().toISOString();
  const agency: Agency = {
    id: newId('agc'), slug: `${slugify(input.name)}-${Math.random().toString(36).slice(2, 6)}`, name: input.name, description: input.description, logoUrl: null, email: input.email, phone: input.phone,
    registrationNumber: input.registrationNumber ?? null, verification: input.registrationNumber ? 'EVIDENCE_SUBMITTED' : 'UNVERIFIED', status: 'PENDING_APPROVAL',
    routing: { strategy: 'LISTING_AGENT', fallback: 'ROUND_ROBIN', escalationMinutes: 60 }, createdAt: now, updatedAt: now,
  };
  await ctx.store.transaction(async (tx) => {
    tx.create(COLLECTIONS.agencies, agency.id, { ...agency, applicantUid: actor.uid });
    auditTx(tx, auditEntry(ctx, actor, 'agency.applied', { kind: 'agency', id: agency.id }, { after: { name: agency.name } }));
  });
  return agency;
}

async function ensureAgentProfile(ctx: ServiceContext, profile: UserProfile, agencyId: string | null): Promise<Agent> {
  if (profile.agentId) {
    const existing = await ctx.store.get<Agent>(COLLECTIONS.agents, profile.agentId);
    if (existing) return existing;
  }
  const now = ctx.now().toISOString();
  const agent: Agent = {
    id: newId('agt'), uid: profile.uid, slug: `${slugify(profile.displayName)}-${profile.uid.slice(-4).toLowerCase()}`, displayName: profile.displayName, bio: '', photoUrl: null,
    phone: profile.phone ?? '', email: profile.email, agencyId, licenceNumber: null, verification: 'UNVERIFIED', active: true, acceptingLeads: true, serviceLocationIds: [],
    openLeadCount: 0, lastAssignedAt: null, createdAt: now, updatedAt: now,
  };
  return agent;
}

export async function approveAgency(ctx: ServiceContext, actor: Actor, agencyId: string, approve: boolean) {
  requirePermission(actor, 'agency:approve');
  const agency = await ctx.store.get<Agency & { applicantUid: string }>(COLLECTIONS.agencies, agencyId);
  if (!agency) throw new DomainError('NOT_FOUND', 'Agency not found');
  if (agency.status !== 'PENDING_APPROVAL') throw new DomainError('INVALID_TRANSITION', 'Agency is not pending approval');
  const applicant = await ctx.store.get<UserProfile>(COLLECTIONS.users, agency.applicantUid);
  if (!applicant) throw new DomainError('NOT_FOUND', 'Applicant not found');
  const agent = approve ? await ensureAgentProfile(ctx, applicant, agencyId) : null;
  await ctx.store.transaction(async (tx) => {
    tx.update(COLLECTIONS.agencies, agencyId, { status: approve ? 'ACTIVE' : 'SUSPENDED', updatedAt: ctx.now().toISOString() });
    if (approve && agent) {
      tx.set(COLLECTIONS.agents, agent.id, { ...agent, agencyId });
      tx.update(COLLECTIONS.users, applicant.uid, { roles: [...new Set([...applicant.roles, 'AGENT', 'AGENCY_ADMIN'])], agencyId, agentId: agent.id, updatedAt: ctx.now().toISOString() });
    }
    auditTx(tx, auditEntry(ctx, actor, approve ? 'agency.approved' : 'agency.rejected', { kind: 'agency', id: agencyId }, { agencyId }));
  });
}

/** Invitation token is returned once (to be emailed); only its hash is stored. */
export async function inviteMember(ctx: ServiceContext, actor: Actor, input: { email: string; role: 'AGENT' | 'AGENCY_ADMIN' }) {
  requirePermission(actor, 'agency:members:manage');
  if (!actor.agencyId) throw new DomainError('FORBIDDEN', 'No agency');
  const token = randomBytes(24).toString('base64url');
  const now = ctx.now();
  const inv: AgencyInvitation = { id: newId('inv'), agencyId: actor.agencyId, email: input.email, role: input.role, status: 'PENDING', tokenHash: hashToken(token), invitedBy: actor.uid, expiresAt: new Date(now.getTime() + 7 * 86400_000).toISOString(), createdAt: now.toISOString() };
  await ctx.store.transaction(async (tx) => {
    tx.create(COLLECTIONS.agencyInvitations, inv.id, inv);
    auditTx(tx, auditEntry(ctx, actor, 'agency.member_invited', { kind: 'agency', id: actor.agencyId! }, { after: { email: inv.email, role: inv.role }, agencyId: actor.agencyId }));
  });
  if (ctx.integrations.email) {
    await ctx.integrations.email.send({ to: inv.email, subject: 'You have been invited to Dwell East', text: `Accept your invitation: ${process.env.NEXT_PUBLIC_SITE_URL ?? ''}/agency/join?invite=${inv.id}.${token}`, idempotencyKey: inv.id }).catch(() => undefined);
  }
  return { invitation: { ...inv, tokenHash: undefined }, acceptUrl: `/agency/join?invite=${inv.id}.${token}` };
}

export async function acceptInvitation(ctx: ServiceContext, actor: Actor, inviteToken: string) {
  const [invId, token] = inviteToken.split('.');
  if (!invId || !token) throw new DomainError('VALIDATION_FAILED', 'Invalid invitation');
  const profile = await ctx.store.get<UserProfile>(COLLECTIONS.users, actor.uid);
  if (!profile) throw new DomainError('FORBIDDEN', 'Complete registration first');
  const inv = await ctx.store.get<AgencyInvitation>(COLLECTIONS.agencyInvitations, invId);
  if (!inv || inv.tokenHash !== hashToken(token) || inv.status !== 'PENDING' || new Date(inv.expiresAt) < ctx.now()) throw new DomainError('NOT_FOUND', 'Invitation is invalid or expired');
  if (inv.email.toLowerCase() !== profile.email.toLowerCase()) throw new DomainError('FORBIDDEN', 'This invitation was sent to a different email address');
  if (profile.agencyId && profile.agencyId !== inv.agencyId) throw new DomainError('CONFLICT', 'You already belong to another agency');
  const agent = await ensureAgentProfile(ctx, profile, inv.agencyId);
  await ctx.store.transaction(async (tx) => {
    const fresh = await tx.get<AgencyInvitation>(COLLECTIONS.agencyInvitations, invId);
    if (fresh?.status !== 'PENDING') throw new DomainError('CONFLICT', 'Invitation already used');
    tx.update(COLLECTIONS.agencyInvitations, invId, { status: 'ACCEPTED' });
    tx.set(COLLECTIONS.agents, agent.id, { ...agent, agencyId: inv.agencyId });
    const roles = new Set([...profile.roles, 'AGENT' as const, ...(inv.role === 'AGENCY_ADMIN' ? (['AGENCY_ADMIN'] as const) : [])]);
    tx.update(COLLECTIONS.users, profile.uid, { roles: [...roles], agencyId: inv.agencyId, agentId: agent.id, updatedAt: ctx.now().toISOString() });
    auditTx(tx, auditEntry(ctx, actor, 'agency.member_joined', { kind: 'agency', id: inv.agencyId }, { agencyId: inv.agencyId }));
  });
  return { agencyId: inv.agencyId, agentId: agent.id };
}

export async function agencyMembers(ctx: ServiceContext, actor: Actor, agencyId: string) {
  if (!canManageAgency(actor, { id: agencyId })) throw new DomainError('FORBIDDEN', 'Not allowed');
  const [agents, invitations] = await Promise.all([
    ctx.store.query<Agent>(COLLECTIONS.agents, { where: [['agencyId', '==', agencyId]], limit: 500 }),
    ctx.store.query<AgencyInvitation>(COLLECTIONS.agencyInvitations, { where: [['agencyId', '==', agencyId], ['status', '==', 'PENDING']], limit: 200 }),
  ]);
  return { agents, invitations: invitations.map((i) => ({ ...i, tokenHash: undefined })) };
}

export async function setAgentActive(ctx: ServiceContext, actor: Actor, agentId: string, active: boolean) {
  const agent = await ctx.store.get<Agent>(COLLECTIONS.agents, agentId);
  if (!agent) throw new DomainError('NOT_FOUND', 'Agent not found');
  if (!isStaff(actor) && !(agent.agencyId && canManageAgency(actor, { id: agent.agencyId }))) throw new DomainError('FORBIDDEN', 'Not allowed');
  await ctx.store.transaction(async (tx) => {
    tx.update(COLLECTIONS.agents, agentId, { active, updatedAt: ctx.now().toISOString() });
    auditTx(tx, auditEntry(ctx, actor, active ? 'agent.activated' : 'agent.deactivated', { kind: 'agent', id: agentId }, { agencyId: agent.agencyId }));
  });
}

/** Independent agent onboarding (no agency) — requires platform approval like agencies; created inactive. */
export async function becomeIndependentAgent(ctx: ServiceContext, actor: Actor) {
  const profile = await ctx.store.get<UserProfile>(COLLECTIONS.users, actor.uid);
  if (!profile) throw new DomainError('FORBIDDEN', 'Complete registration first');
  if (profile.agentId) throw new DomainError('CONFLICT', 'You already have an agent profile');
  const agent = { ...(await ensureAgentProfile(ctx, profile, null)), active: false };
  await ctx.store.transaction(async (tx) => {
    tx.create(COLLECTIONS.agents, agent.id, agent);
    tx.update(COLLECTIONS.users, profile.uid, { agentId: agent.id, updatedAt: ctx.now().toISOString() });
    auditTx(tx, auditEntry(ctx, actor, 'agent.applied', { kind: 'agent', id: agent.id }));
  });
  return agent;
}

export async function approveIndependentAgent(ctx: ServiceContext, actor: Actor, agentId: string) {
  requirePermission(actor, 'user:manage');
  const agent = await ctx.store.get<Agent>(COLLECTIONS.agents, agentId);
  if (!agent) throw new DomainError('NOT_FOUND', 'Agent not found');
  const profile = await ctx.store.get<UserProfile>(COLLECTIONS.users, agent.uid);
  await ctx.store.transaction(async (tx) => {
    tx.update(COLLECTIONS.agents, agentId, { active: true, updatedAt: ctx.now().toISOString() });
    if (profile) tx.update(COLLECTIONS.users, profile.uid, { roles: [...new Set([...profile.roles, 'AGENT' as const])] });
    auditTx(tx, auditEntry(ctx, actor, 'agent.approved', { kind: 'agent', id: agentId }));
  });
}

export async function getMyAgentProfile(ctx: ServiceContext, actor: Actor) {
  if (!actor.agentId) return null;
  const agent = await ctx.store.get<Agent>(COLLECTIONS.agents, actor.agentId);
  const agency = agent?.agencyId ? await ctx.store.get<Agency>(COLLECTIONS.agencies, agent.agencyId) : null;
  return agent ? { agent, agency } : null;
}

/** Agents edit their own public profile. Verification status is never self-editable. */
export async function updateMyAgentProfile(ctx: ServiceContext, actor: Actor, input: { displayName: string; bio: string; phone: string; licenceNumber?: string; acceptingLeads: boolean; serviceLocationIds: string[] }) {
  if (!actor.agentId) throw new DomainError('FORBIDDEN', 'No agent profile');
  const agent = await ctx.store.get<Agent>(COLLECTIONS.agents, actor.agentId);
  if (!agent) throw new DomainError('NOT_FOUND', 'Agent not found');
  const patch: Partial<Agent> = {
    displayName: input.displayName, bio: input.bio, phone: input.phone, acceptingLeads: input.acceptingLeads, serviceLocationIds: input.serviceLocationIds, updatedAt: ctx.now().toISOString(),
  };
  // Changing the licence number invalidates a previous verification.
  if ((input.licenceNumber ?? null) !== agent.licenceNumber) Object.assign(patch, { licenceNumber: input.licenceNumber ?? null, verification: 'UNVERIFIED' });
  await ctx.store.transaction(async (tx) => {
    tx.update(COLLECTIONS.agents, agent.id, patch);
    auditTx(tx, auditEntry(ctx, actor, 'agent.profile_updated', { kind: 'agent', id: agent.id }, { before: agent, after: patch, agencyId: agent.agencyId }));
  });
  ctx.revalidate([cacheTags.agent(agent.id)]);
  return { ...agent, ...patch };
}

export async function listAgentsAdmin(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'user:read');
  return ctx.store.query<Agent>(COLLECTIONS.agents, { orderBy: [['createdAt', 'desc']], limit: 300 });
}
