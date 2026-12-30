import {
  DomainError, LEAD_TRANSITIONS, assertTransition, leadDedupKey, scoreLead, routeLead, isLeadOverdue, OPEN_LEAD_STAGES, isTaskOverdue,
  type Actor, type Agent, type Agency, type CrmActivity, type CrmTask, type Enquiry, type Lead, type LeadAssignment, type LeadSource,
  type LeadStage, type LostReason, type NicheId, type Property, type UserProfile, type Viewing, type RoutingCandidate, type DomainEvent,
} from '@dwell-east/domain';
import { canAssignLead, canReadLead, canUpdateLead, canManageTask, hasPermission, requirePermission } from '@dwell-east/permissions';
import type { EnquiryInput, manualLeadSchema, z } from '@dwell-east/validation';
import type { AgentDashboardSummary, LeadDetail, Page } from '@dwell-east/contracts';
import { newId } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Tx, type Where } from '../store/types';
import { auditEntry, auditTx } from './audit';
import { dispatchEvents, makeEvent, recordEventTx } from './events';
import { toPublicProperty } from './properties';
import { resolveCampaign } from './attribution';

const DEFAULT_ESCALATION_MINUTES = 60;
const reached = (l: Pick<Lead, 'reachedStages' | 'stage'>, to: LeadStage): LeadStage[] => [...new Set([...(l.reachedStages ?? [l.stage]), to])];

function activity(ctx: ServiceContext, leadId: string, agencyId: string | null, type: CrmActivity['type'], summary: string, actorUid: string, opts: { body?: string | null; customerVisible?: boolean } = {}): CrmActivity {
  return { id: newId('act'), leadId, type, summary, body: opts.body ?? null, actorUid, agencyId, customerVisible: opts.customerVisible ?? false, at: ctx.now().toISOString() };
}

async function routingCandidates(ctx: ServiceContext, agencyId: string | null, listingAgentId: string | null): Promise<RoutingCandidate[]> {
  const agents = agencyId
    ? await ctx.store.query<Agent>(COLLECTIONS.agents, { where: [['agencyId', '==', agencyId], ['active', '==', true]], limit: 200 })
    : listingAgentId ? ((await ctx.store.getMany<Agent>(COLLECTIONS.agents, [listingAgentId])) ?? []) : [];
  // Open-lead counts are computed from the leads collection (not a denormalised counter) so they can never drift.
  const counts = await Promise.all(agents.map((a) => ctx.store.count(COLLECTIONS.leads, [['assignedAgentId', '==', a.id], ['stage', 'in', [...OPEN_LEAD_STAGES]]])));
  return agents.map((a, i) => ({ agentId: a.id, agencyId: a.agencyId, active: a.active, acceptingLeads: a.acceptingLeads, openLeadCount: counts[i] ?? 0, lastAssignedAt: a.lastAssignedAt }));
}

/** Apply an assignment inside a transaction: lead fields, agent counters, history, timeline, audit, event. */
function applyAssignmentTx(tx: Tx, ctx: ServiceContext, lead: Lead, toAgent: Agent | null, fromAgent: Agent | null, reason: string, actorUid: string, events: DomainEvent[]): Lead {
  const now = ctx.now().toISOString();
  const next: Lead = { ...lead, assignedAgentId: toAgent?.id ?? null, stage: toAgent && lead.stage === 'NEW' ? 'ASSIGNED' : lead.stage, stageEnteredAt: toAgent && lead.stage === 'NEW' ? now : lead.stageEnteredAt, reachedStages: reached(lead, toAgent && lead.stage === 'NEW' ? 'ASSIGNED' : lead.stage), escalated: false, updatedAt: now, lastActivityAt: now };
  if (toAgent) tx.update(COLLECTIONS.agents, toAgent.id, { lastAssignedAt: now });
  const asg: LeadAssignment = { id: newId('asg'), leadId: lead.id, fromAgentId: fromAgent?.id ?? null, toAgentId: toAgent?.id ?? null, agencyId: lead.agencyId, reason, actorUid, at: now };
  tx.create(COLLECTIONS.leadAssignments, asg.id, asg);
  const act = activity(ctx, lead.id, lead.agencyId, 'ASSIGNMENT', toAgent ? `Assigned to ${toAgent.displayName}` : 'Placed in unassigned queue', actorUid, { body: reason });
  tx.create(COLLECTIONS.crmActivities, act.id, act);
  if (toAgent) {
    const ev = makeEvent(ctx, 'lead.assigned', actorUid, { kind: 'lead', id: lead.id }, { leadId: lead.id, agentId: toAgent.id, propertyId: lead.primaryPropertyId ?? undefined });
    recordEventTx(tx, ev);
    events.push(ev);
  }
  return next;
}

/**
 * Public enquiry → CRM lead (Acceptance Test A). Deduplicates by contact within open leads, retains source and property,
 * scores the lead, routes it per the agency's rules, records the timeline and emits events for notifications.
 */
export async function submitEnquiry(ctx: ServiceContext, actor: Actor | null, input: EnquiryInput & { requestedViewing?: boolean; sourceOverride?: LeadSource }) {
  const property = await ctx.store.get<Property>(COLLECTIONS.properties, input.propertyId);
  if (!property || property.status !== 'AVAILABLE') throw new DomainError('NOT_FOUND', 'This property is no longer available for enquiries');
  const agency = property.agencyId ? await ctx.store.get<Agency>(COLLECTIONS.agencies, property.agencyId) : null;
  const candidates = await routingCandidates(ctx, property.agencyId, property.agentId);
  const profile = actor ? await ctx.store.get<UserProfile>(COLLECTIONS.users, actor.uid) : null;
  const email = input.email ?? profile?.email ?? null;
  const phone = input.phone ?? profile?.phone ?? null;
  const dedupKey = leadDedupKey({ email, phone });
  const source = input.sourceOverride ?? input.source;
  const campaign = await resolveCampaign(ctx, input.attribution);
  const events: DomainEvent[] = [];
  const now = ctx.now().toISOString();

  const result = await ctx.store.transaction(async (tx) => {
    // Find an open lead for the same contact within the same agency scope.
    const where: Where[] = [['dedupKey', '==', dedupKey], ['agencyId', '==', property.agencyId]];
    const existing = dedupKey ? (await tx.query<Lead>(COLLECTIONS.leads, { where, limit: 5 })).find((l) => OPEN_LEAD_STAGES.includes(l.stage)) : undefined;
    const agents = await tx.query<Agent>(COLLECTIONS.agents, { where: [['id', 'in', [...new Set([property.agentId, ...candidates.map((c) => c.agentId)])].slice(0, 30)]] });

    const enquiryCount = (existing ? 1 : 0) + 1;
    const s = scoreLead({ hasPhone: !!phone, hasEmail: !!email, emailVerified: !!actor?.emailVerified, messageLength: input.message.length, requestedViewing: !!input.requestedViewing, enquiryCount, budgetWithinListingRange: null, source });

    let lead: Lead;
    if (existing) {
      lead = { ...existing, propertyIds: [...new Set([...existing.propertyIds, property.id])], customerUid: existing.customerUid ?? actor?.uid ?? null, email: existing.email ?? email, phone: existing.phone ?? phone, score: Math.max(existing.score, s.score), scoreBand: s.score > existing.score ? s.band : existing.scoreBand, lastActivityAt: now, updatedAt: now };
    } else {
      lead = {
        id: newId('lead'), dedupKey, customerUid: actor?.uid ?? null, name: input.name, email, phone, stage: 'NEW', stageEnteredAt: now, source, campaign: input.attribution?.utmCampaign ?? null,
        campaignId: campaign?.id ?? null, attribution: input.attribution ?? null, reachedStages: ['NEW'], firstContactAt: null, propertyIds: [property.id], primaryPropertyId: property.id, agencyId: property.agencyId, assignedAgentId: null, score: s.score, scoreBand: s.band,
        lostReason: null, escalated: false, lastActivityAt: now, createdAt: now, updatedAt: now,
      };
      const created = makeEvent(ctx, 'lead.created', actor?.uid ?? 'anonymous', { kind: 'lead', id: lead.id }, { leadId: lead.id, propertyId: property.id, source });
      recordEventTx(tx, created);
      events.push(created);
    }

    const enquiry: Enquiry = { id: newId('enq'), propertyId: property.id, leadId: lead.id, customerUid: actor?.uid ?? null, name: input.name, email, phone, message: input.message, source, consentToContact: input.consentToContact, attribution: input.attribution ?? null, createdAt: now };
    tx.create(COLLECTIONS.enquiries, enquiry.id, enquiry);
    const act = activity(ctx, lead.id, lead.agencyId, 'ENQUIRY', `Enquiry about ${property.title}`, actor?.uid ?? 'anonymous', { body: input.message, customerVisible: true });
    tx.create(COLLECTIONS.crmActivities, act.id, act);

    if (!lead.assignedAgentId) {
      const decision = routeLead({ listingAgentId: property.agentId, listingAgencyId: property.agencyId, strategy: agency?.routing.strategy ?? 'LISTING_AGENT', fallback: agency?.routing.fallback ?? 'UNASSIGNED_QUEUE' }, candidates);
      const toAgent = decision.kind === 'AGENT' ? (agents.find((a) => a.id === decision.agentId) ?? null) : null;
      lead = applyAssignmentTx(tx, ctx, lead, toAgent, null, decision.reason, 'system', events);
    } else {
      const ev = makeEvent(ctx, 'lead.updated', actor?.uid ?? 'anonymous', { kind: 'lead', id: lead.id }, { leadId: lead.id, propertyId: property.id, reason: 'new_enquiry' });
      recordEventTx(tx, ev);
      events.push(ev);
    }
    tx.set(COLLECTIONS.leads, lead.id, lead);
    const enqEv = makeEvent(ctx, 'enquiry.created', actor?.uid ?? 'anonymous', { kind: 'enquiry', id: enquiry.id }, { leadId: lead.id, propertyId: property.id });
    recordEventTx(tx, enqEv);
    const anaId = newId('ana');
    tx.create(COLLECTIONS.analyticsEvents, anaId, { id: anaId, name: 'enquiry_submitted', propertyId: property.id, agencyId: property.agencyId, agentId: property.agentId, sessionId: null, at: now });
    return { enquiryId: enquiry.id, leadId: lead.id, lead };
  });
  await dispatchEvents(ctx, events);
  return result;
}

/** Phone, walk-in and referral leads captured by staff. Routed like any other lead; the customer's consent is recorded. */
export async function createManualLead(ctx: ServiceContext, actor: Actor, input: z.infer<typeof manualLeadSchema>) {
  requirePermission(actor, 'lead:update:own');
  const property = input.propertyId ? await ctx.store.get<Property>(COLLECTIONS.properties, input.propertyId) : null;
  if (input.propertyId && (!property || property.status !== 'AVAILABLE')) throw new DomainError('VALIDATION_FAILED', 'Choose a listing that is available');
  if (property && !canReadLead(actor, { agencyId: property.agencyId, assignedAgentId: property.agentId }) && property.agencyId !== (actor.agencyId ?? null)) throw new DomainError('VALIDATION_FAILED', 'Choose one of your agency’s listings');
  if (property && !property.agencyId && property.agentId !== actor.agentId && !hasPermission(actor, 'lead:read:any')) throw new DomainError('VALIDATION_FAILED', 'Choose one of your own listings');
  const agencyId = property ? property.agencyId : (actor.agencyId ?? null);
  const own = actor.agentId ? await ctx.store.get<Agent>(COLLECTIONS.agents, actor.agentId) : null;
  const toAgent = own && own.agencyId === agencyId ? own : property ? await ctx.store.get<Agent>(COLLECTIONS.agents, property.agentId) : null;
  const dedupKey = leadDedupKey({ email: input.email, phone: input.phone });
  const now = ctx.now().toISOString();
  const s = scoreLead({ hasPhone: !!input.phone, hasEmail: !!input.email, emailVerified: false, messageLength: input.note?.length ?? 0, requestedViewing: false, enquiryCount: 1, budgetWithinListingRange: null, source: input.source });
  const events: DomainEvent[] = [];
  const lead = await ctx.store.transaction(async (tx) => {
    const same = await tx.query<Lead>(COLLECTIONS.leads, { where: [['dedupKey', '==', dedupKey], ['agencyId', '==', agencyId]], limit: 5 });
    const open = same.find((l) => OPEN_LEAD_STAGES.includes(l.stage));
    if (open) throw new DomainError('CONFLICT', canReadLead(actor, open) ? `${open.name} already has an open lead with this contact` : 'A colleague already has an open lead with this contact');
    let l: Lead = {
      id: newId('lead'), dedupKey, customerUid: null, name: input.name, email: input.email ?? null, phone: input.phone ?? null, stage: 'NEW', stageEnteredAt: now, source: input.source, campaign: input.campaign ?? null,
      campaignId: null, attribution: null, reachedStages: ['NEW'], firstContactAt: null, propertyIds: property ? [property.id] : [], primaryPropertyId: property?.id ?? null, agencyId, assignedAgentId: null,
      score: s.score, scoreBand: s.band, lostReason: null, escalated: false, lastActivityAt: now, createdAt: now, updatedAt: now,
    };
    const created = makeEvent(ctx, 'lead.created', actor.uid, { kind: 'lead', id: l.id }, { leadId: l.id, source: l.source });
    recordEventTx(tx, created);
    events.push(created);
    const act = activity(ctx, l.id, agencyId, 'NOTE', 'Lead added by staff', actor.uid, { body: `Customer agreed to be contacted.${input.note ? `\n${input.note}` : ''}` });
    tx.create(COLLECTIONS.crmActivities, act.id, act);
    l = applyAssignmentTx(tx, ctx, l, toAgent?.active ? toAgent : null, null, 'Added by staff', actor.uid, events);
    tx.set(COLLECTIONS.leads, l.id, l);
    auditTx(tx, auditEntry(ctx, actor, 'lead.created', { kind: 'lead', id: l.id }, { after: { source: l.source, propertyId: l.primaryPropertyId }, agencyId }));
    return l;
  });
  await dispatchEvents(ctx, events);
  return lead;
}

export async function listLeads(ctx: ServiceContext, actor: Actor, q: { stage?: LeadStage; scope?: 'mine' | 'agency' | 'all' | 'unassigned'; page?: number; pageSize?: number }): Promise<Page<Lead>> {
  const where: Where[] = [];
  const scope = q.scope ?? 'mine';
  if (scope === 'all') requirePermission(actor, 'lead:read:any');
  else if (scope === 'agency' || scope === 'unassigned') {
    if (hasPermission(actor, 'lead:read:any') && scope === 'unassigned') where.push(['assignedAgentId', '==', null]);
    else {
      requirePermission(actor, 'lead:read:agency');
      if (!actor.agencyId) throw new DomainError('FORBIDDEN', 'No agency');
      where.push(['agencyId', '==', actor.agencyId]);
      if (scope === 'unassigned') where.push(['assignedAgentId', '==', null]);
    }
  } else {
    requirePermission(actor, 'lead:read:own');
    if (!actor.agentId) return { items: [], page: 1, pageSize: 0, total: 0, totalPages: 0 };
    where.push(['assignedAgentId', '==', actor.agentId]);
  }
  if (q.stage) where.push(['stage', '==', q.stage]);
  const pageSize = Math.min(q.pageSize ?? 25, 100);
  const page = Math.max(1, q.page ?? 1);
  const [items, total] = await Promise.all([
    ctx.store.query<Lead>(COLLECTIONS.leads, { where, orderBy: [['lastActivityAt', 'desc']], limit: pageSize, offset: (page - 1) * pageSize }),
    ctx.store.count(COLLECTIONS.leads, where),
  ]);
  return { items, page, pageSize, total, totalPages: Math.ceil(total / pageSize) };
}

async function loadLeadFor(ctx: ServiceContext, actor: Actor, id: string, mode: 'read' | 'update') {
  const lead = await ctx.store.get<Lead>(COLLECTIONS.leads, id);
  if (!lead) throw new DomainError('NOT_FOUND', 'Lead not found');
  const ok = mode === 'read' ? canReadLead(actor, lead) : canUpdateLead(actor, lead);
  if (!ok) throw new DomainError(mode === 'read' ? 'NOT_FOUND' : 'FORBIDDEN', mode === 'read' ? 'Lead not found' : 'You cannot update this lead');
  return lead;
}

export async function getLeadDetail(ctx: ServiceContext, actor: Actor, id: string): Promise<LeadDetail> {
  const lead = await loadLeadFor(ctx, actor, id, 'read');
  const [activities, tasks, viewings, properties, assignments] = await Promise.all([
    ctx.store.query<CrmActivity>(COLLECTIONS.crmActivities, { where: [['leadId', '==', id]], orderBy: [['at', 'desc']], limit: 200 }),
    ctx.store.query<CrmTask>(COLLECTIONS.crmTasks, { where: [['leadId', '==', id]], orderBy: [['dueAt', 'asc']], limit: 100 }),
    ctx.store.query<Viewing>(COLLECTIONS.viewings, { where: [['leadId', '==', id]], orderBy: [['startsAt', 'desc']], limit: 50 }),
    ctx.store.getMany<Property>(COLLECTIONS.properties, lead.propertyIds.slice(0, 30)),
    ctx.store.query<LeadAssignment>(COLLECTIONS.leadAssignments, { where: [['leadId', '==', id]], orderBy: [['at', 'desc']], limit: 50 }),
  ]);
  return { lead, activities, tasks, viewings, properties: properties.map(toPublicProperty), assignmentHistory: assignments.map(({ toAgentId, fromAgentId, reason, at }) => ({ toAgentId, fromAgentId, reason, at })) };
}

/** Staff say which audience a lead belongs to. The app suggests, by fixed rules, but never decides. */
export async function setLeadNiche(ctx: ServiceContext, actor: Actor, id: string, niche: NicheId | null) {
  await loadLeadFor(ctx, actor, id, 'update');
  return ctx.store.transaction(async (tx) => {
    const l = (await tx.get<Lead>(COLLECTIONS.leads, id))!;
    const now = ctx.now().toISOString();
    const next: Lead = { ...l, niche, nicheSetBy: niche ? actor.uid : null, nicheSetAt: niche ? now : null, updatedAt: now };
    tx.set(COLLECTIONS.leads, id, next);
    auditTx(tx, auditEntry(ctx, actor, 'lead.niche_changed', { kind: 'lead', id }, { before: { niche: l.niche ?? null }, after: { niche }, agencyId: l.agencyId }));
    return next;
  });
}

/** Stage change. Internal stage moves for viewings are made by the viewing service with `system` semantics. */
export async function changeLeadStage(ctx: ServiceContext, actor: Actor, id: string, to: LeadStage, opts: { lostReason?: LostReason; note?: string } = {}) {
  await loadLeadFor(ctx, actor, id, 'update');
  if (to === 'LOST' && !opts.lostReason) throw new DomainError('VALIDATION_FAILED', 'A lost reason is required');
  if (to === 'ASSIGNED') throw new DomainError('VALIDATION_FAILED', 'Use assignment to (re)assign a lead');
  const events: DomainEvent[] = [];
  const lead = await ctx.store.transaction(async (tx) => {
    const l = (await tx.get<Lead>(COLLECTIONS.leads, id))!;
    const next = moveStageTx(tx, ctx, l, to, actor.uid, opts, events);
    auditTx(tx, auditEntry(ctx, actor, 'lead.stage_changed', { kind: 'lead', id }, { before: { stage: l.stage }, after: { stage: to, lostReason: opts.lostReason ?? null }, agencyId: l.agencyId }));
    return next;
  });
  await dispatchEvents(ctx, events);
  return lead;
}

export function moveStageTx(tx: Tx, ctx: ServiceContext, l: Lead, to: LeadStage, actorUid: string, opts: { lostReason?: LostReason; note?: string }, events: DomainEvent[]): Lead {
  if (l.stage === to) return l;
  assertTransition('Lead', LEAD_TRANSITIONS, l.stage, to);
  const now = ctx.now().toISOString();
  const next: Lead = { ...l, stage: to, stageEnteredAt: now, reachedStages: reached(l, to), firstContactAt: l.firstContactAt ?? (to === 'CONTACTED' ? now : null), lostReason: to === 'LOST' ? (opts.lostReason ?? 'OTHER') : null, lastActivityAt: now, updatedAt: now };
  tx.set(COLLECTIONS.leads, l.id, next);
  const act = activity(ctx, l.id, l.agencyId, 'STAGE_CHANGE', `Stage: ${l.stage} → ${to}`, actorUid, { body: opts.note ?? (opts.lostReason ? `Reason: ${opts.lostReason}` : null) });
  tx.create(COLLECTIONS.crmActivities, act.id, act);
  const ev = makeEvent(ctx, 'lead.stage_changed', actorUid, { kind: 'lead', id: l.id }, { leadId: l.id, from: l.stage, to, propertyId: l.primaryPropertyId ?? undefined });
  recordEventTx(tx, ev);
  events.push(ev);
  const anaId = newId('ana');
  if (to === 'CONVERTED') tx.create(COLLECTIONS.analyticsEvents, anaId, { id: anaId, name: 'lead_converted', propertyId: l.primaryPropertyId, agencyId: l.agencyId, agentId: l.assignedAgentId, sessionId: null, at: now });
  return next;
}

export async function assignLead(ctx: ServiceContext, actor: Actor, id: string, agentId: string, reason: string) {
  const target = await ctx.store.get<Agent>(COLLECTIONS.agents, agentId);
  if (!target || !target.active) throw new DomainError('VALIDATION_FAILED', 'Agent not found or inactive');
  const events: DomainEvent[] = [];
  const lead = await ctx.store.transaction(async (tx) => {
    const l = await tx.get<Lead>(COLLECTIONS.leads, id);
    if (!l) throw new DomainError('NOT_FOUND', 'Lead not found');
    if (!canAssignLead(actor, l, target.agencyId)) throw new DomainError('FORBIDDEN', 'You cannot assign this lead to that agent');
    if (l.agencyId && target.agencyId !== l.agencyId) throw new DomainError('FORBIDDEN', 'Leads stay within the listing agency');
    const from = l.assignedAgentId ? await tx.get<Agent>(COLLECTIONS.agents, l.assignedAgentId) : null;
    const to = (await tx.get<Agent>(COLLECTIONS.agents, agentId))!;
    let next = applyAssignmentTx(tx, ctx, l, to, from, reason, actor.uid, events);
    if (l.stage === 'LOST') next = { ...next, stage: 'ASSIGNED', stageEnteredAt: ctx.now().toISOString(), lostReason: null };
    tx.set(COLLECTIONS.leads, id, next);
    auditTx(tx, auditEntry(ctx, actor, 'lead.assigned', { kind: 'lead', id }, { before: { agentId: l.assignedAgentId }, after: { agentId }, agencyId: l.agencyId }));
    return next;
  });
  await dispatchEvents(ctx, events);
  return lead;
}

export async function logActivity(ctx: ServiceContext, actor: Actor, leadId: string, input: { type: CrmActivity['type']; summary: string; body?: string; customerVisible: boolean }) {
  const lead = await loadLeadFor(ctx, actor, leadId, 'update');
  const act = activity(ctx, leadId, lead.agencyId, input.type, input.summary, actor.uid, { body: input.body ?? null, customerVisible: input.customerVisible });
  const events: DomainEvent[] = [];
  await ctx.store.transaction(async (tx) => {
    const l = (await tx.get<Lead>(COLLECTIONS.leads, leadId))!;
    tx.create(COLLECTIONS.crmActivities, act.id, act);
    // First outbound contact moves ASSIGNED → CONTACTED automatically.
    const outbound = ['CALL', 'EMAIL', 'WHATSAPP', 'SMS', 'MEETING'].includes(input.type);
    if (outbound && l.stage === 'ASSIGNED') moveStageTx(tx, ctx, l, 'CONTACTED', actor.uid, {}, events);
    else tx.update(COLLECTIONS.leads, leadId, { lastActivityAt: act.at, updatedAt: act.at, ...(outbound && !l.firstContactAt ? { firstContactAt: act.at } : {}) });
  });
  await dispatchEvents(ctx, events);
  return act;
}

// ---------------- Tasks ----------------
export async function createTask(ctx: ServiceContext, actor: Actor, input: { leadId?: string; assigneeAgentId?: string; type: CrmTask['type']; title: string; notes?: string; priority: CrmTask['priority']; dueAt: string; reminderAt?: string }) {
  const lead = input.leadId ? await loadLeadFor(ctx, actor, input.leadId, 'update') : null;
  const assignee = input.assigneeAgentId ?? actor.agentId;
  if (!assignee) throw new DomainError('VALIDATION_FAILED', 'Choose who owns this task');
  const agent = await ctx.store.get<Agent>(COLLECTIONS.agents, assignee);
  if (!agent) throw new DomainError('VALIDATION_FAILED', 'Agent not found');
  if (!canManageTask(actor, { assigneeAgentId: assignee, agencyId: agent.agencyId })) throw new DomainError('FORBIDDEN', 'You cannot assign tasks to this agent');
  const now = ctx.now().toISOString();
  const task: CrmTask = { id: newId('tsk'), leadId: lead?.id ?? null, agencyId: agent.agencyId, assigneeAgentId: assignee, type: input.type, title: input.title, notes: input.notes ?? null, priority: input.priority, status: 'OPEN', dueAt: input.dueAt, reminderAt: input.reminderAt ?? null, completedAt: null, sourceKey: null, createdBy: actor.uid, createdAt: now, updatedAt: now };
  await ctx.store.create(COLLECTIONS.crmTasks, task.id, task);
  return task;
}

export async function listTasks(ctx: ServiceContext, actor: Actor, q: { scope?: 'mine' | 'agency'; status?: CrmTask['status'] }) {
  const where: Where[] = [];
  if (q.scope === 'agency') {
    requirePermission(actor, 'task:manage:agency');
    where.push(['agencyId', '==', actor.agencyId ?? '__none__']);
  } else {
    if (!actor.agentId) return [];
    where.push(['assigneeAgentId', '==', actor.agentId]);
  }
  if (q.status) where.push(['status', '==', q.status]);
  return ctx.store.query<CrmTask>(COLLECTIONS.crmTasks, { where, orderBy: [['dueAt', 'asc']], limit: 200 });
}

export async function updateTask(ctx: ServiceContext, actor: Actor, id: string, patch: { status?: CrmTask['status']; dueAt?: string; priority?: CrmTask['priority']; notes?: string }) {
  return ctx.store.transaction(async (tx) => {
    const t = await tx.get<CrmTask>(COLLECTIONS.crmTasks, id);
    if (!t) throw new DomainError('NOT_FOUND', 'Task not found');
    if (!canManageTask(actor, t)) throw new DomainError('FORBIDDEN', 'Not allowed');
    const now = ctx.now().toISOString();
    const next: CrmTask = { ...t, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)), completedAt: patch.status === 'DONE' ? now : t.completedAt, updatedAt: now };
    tx.set(COLLECTIONS.crmTasks, id, next);
    if (patch.status === 'DONE' && t.leadId) {
      const act = activity(ctx, t.leadId, t.agencyId, 'TASK', `Completed task: ${t.title}`, actor.uid);
      tx.create(COLLECTIONS.crmActivities, act.id, act);
    }
    return next;
  });
}

// ---------------- Dashboards & sweeps ----------------
export async function agentDashboard(ctx: ServiceContext, actor: Actor): Promise<AgentDashboardSummary> {
  const agencyScope = hasPermission(actor, 'lead:read:agency') && actor.agencyId;
  const leadWhere: Where[] = agencyScope ? [['agencyId', '==', actor.agencyId]] : [['assignedAgentId', '==', actor.agentId ?? '__none__']];
  const propWhere: Where[] = agencyScope ? [['agencyId', '==', actor.agencyId]] : [['agentId', '==', actor.agentId ?? '__none__']];
  const viewWhere: Where[] = agencyScope ? [['agencyId', '==', actor.agencyId]] : [['agentId', '==', actor.agentId ?? '__none__']];
  const now = ctx.now();
  const [leads, props, viewings, tasks] = await Promise.all([
    ctx.store.query<Lead>(COLLECTIONS.leads, { where: leadWhere, limit: 2000 }),
    ctx.store.query<Property>(COLLECTIONS.properties, { where: propWhere, limit: 2000 }),
    ctx.store.query<Viewing>(COLLECTIONS.viewings, { where: [...viewWhere, ['startsAt', '>=', now.toISOString()]], orderBy: [['startsAt', 'asc']], limit: 10 }),
    actor.agentId ? ctx.store.query<CrmTask>(COLLECTIONS.crmTasks, { where: [['assigneeAgentId', '==', actor.agentId]], limit: 500 }) : Promise.resolve([]),
  ]);
  const closed = leads.filter((l) => l.stage === 'CONVERTED' || l.stage === 'LOST');
  const listingsByStatus: Record<string, number> = {};
  for (const p of props) listingsByStatus[p.status] = (listingsByStatus[p.status] ?? 0) + 1;
  return {
    openLeads: leads.filter((l) => OPEN_LEAD_STAGES.includes(l.stage)).length,
    newLeads: leads.filter((l) => l.stage === 'NEW' || l.stage === 'ASSIGNED').length,
    overdueTasks: tasks.filter((t) => isTaskOverdue(t, now)).length,
    upcomingViewings: viewings.filter((v) => v.status === 'CONFIRMED' || v.status === 'REQUESTED'),
    listingsByStatus,
    conversionRate: closed.length ? closed.filter((l) => l.stage === 'CONVERTED').length / closed.length : null,
  };
}

/** Cron: escalate leads not handled within the agency SLA. Idempotent: escalated leads are skipped. */
export async function escalateOverdueLeads(ctx: ServiceContext) {
  const now = ctx.now();
  const candidates = await ctx.store.query<Lead>(COLLECTIONS.leads, { where: [['stage', 'in', ['NEW', 'ASSIGNED']], ['escalated', '==', false]], limit: 500 });
  const events: DomainEvent[] = [];
  for (const l of candidates) {
    const agency = l.agencyId ? await ctx.store.get<Agency>(COLLECTIONS.agencies, l.agencyId) : null;
    if (!isLeadOverdue(l.stage, l.stageEnteredAt, now, agency?.routing.escalationMinutes ?? DEFAULT_ESCALATION_MINUTES)) continue;
    await ctx.store.transaction(async (tx) => {
      const fresh = await tx.get<Lead>(COLLECTIONS.leads, l.id);
      if (!fresh || fresh.escalated || !['NEW', 'ASSIGNED'].includes(fresh.stage)) return;
      tx.update(COLLECTIONS.leads, l.id, { escalated: true, updatedAt: now.toISOString() });
      const ev = makeEvent(ctx, 'lead.escalated', 'system', { kind: 'lead', id: l.id }, { leadId: l.id });
      recordEventTx(tx, ev);
      events.push(ev);
    });
  }
  await dispatchEvents(ctx, events);
  return events.length;
}

export type { UserProfile };
