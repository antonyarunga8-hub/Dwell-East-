import {
  DEFAULT_AUTOMATION_RULES, executionKey, rulesForEvent, type AutomationAction, type AutomationExecution, type AutomationRule,
  type DomainEvent, type Lead, type Viewing, type Agent, type Payment, type Property, type UserProfile, type CrmTask, DomainError,
} from '@dwell-east/domain';
import { newId } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';
import { notify } from './notifications';

export async function loadRules(ctx: ServiceContext): Promise<AutomationRule[]> {
  const stored = await ctx.store.query<AutomationRule>(COLLECTIONS.automationRules, { limit: 200 });
  if (stored.length === 0) return DEFAULT_AUTOMATION_RULES; // seeded lazily; admins persist edits
  // Stored versions override defaults with the same id.
  const byId = new Map(DEFAULT_AUTOMATION_RULES.map((r) => [r.id, r]));
  for (const r of stored) byId.set(r.id, r);
  return [...byId.values()];
}

interface ResolvedSubject {
  lead: Lead | null;
  viewing: Viewing | null;
  payment: Payment | null;
  property: Property | null;
  data?: Record<string, unknown>;
}

async function resolve(ctx: ServiceContext, e: DomainEvent): Promise<ResolvedSubject> {
  const d = e.data as Record<string, string | undefined>;
  const get = async <T,>(c: string, id?: string | null) => (id ? ctx.store.get<T>(c, id) : null);
  const viewing = e.subject.kind === 'viewing' ? await get<Viewing>(COLLECTIONS.viewings, e.subject.id) : null;
  const payment = e.subject.kind === 'payment' ? await get<Payment>(COLLECTIONS.payments, e.subject.id) : null;
  const leadId = e.subject.kind === 'lead' ? e.subject.id : (d.leadId ?? viewing?.leadId);
  const lead = await get<Lead>(COLLECTIONS.leads, leadId);
  const propertyId = e.subject.kind === 'property' ? e.subject.id : (d.propertyId ?? viewing?.propertyId ?? payment?.propertyId ?? lead?.primaryPropertyId);
  const property = await get<Property>(COLLECTIONS.properties, propertyId);
  return { lead, viewing, payment, property, data: e.data };
}

const usersWithRole = async (ctx: ServiceContext, role: string) =>
  (await ctx.store.query<UserProfile>(COLLECTIONS.users, { where: [['roles', 'array-contains', role]], limit: 20 })).map((u) => u.uid);

async function recipients(ctx: ServiceContext, who: Extract<AutomationAction, { type: 'notify' }>['recipient'], s: ResolvedSubject): Promise<string[]> {
  switch (who) {
    case 'assigned_agent': {
      const agentId = s.viewing?.agentId ?? s.lead?.assignedAgentId ?? s.payment?.agentId ?? s.property?.agentId;
      const agent = agentId ? await ctx.store.get<Agent>(COLLECTIONS.agents, agentId) : null;
      return agent ? [agent.uid] : [];
    }
    case 'customer': {
      const uid = s.viewing?.customerUid ?? s.payment?.customerUid ?? s.lead?.customerUid;
      return uid ? [uid] : [];
    }
    case 'agency_admins': {
      const agencyId = s.lead?.agencyId ?? s.property?.agencyId;
      if (!agencyId) return (await ctx.store.query<UserProfile>(COLLECTIONS.users, { where: [['roles', 'array-contains', 'PLATFORM_ADMIN']], limit: 20 })).map((u) => u.uid);
      return (await ctx.store.query<UserProfile>(COLLECTIONS.users, { where: [['agencyId', '==', agencyId], ['roles', 'array-contains', 'AGENCY_ADMIN']], limit: 20 })).map((u) => u.uid);
    }
    case 'subject_user':
      return typeof s.data?.uid === 'string' ? [s.data.uid] : [];
    case 'sourcing_managers':
    case 'marketing_managers': {
      const team = await usersWithRole(ctx, who === 'sourcing_managers' ? 'SOURCING_MANAGER' : 'MARKETING_MANAGER');
      return team.length ? team : usersWithRole(ctx, 'PLATFORM_ADMIN'); // never drop work because a team has no manager yet
    }
    case 'platform_admins':
      return (await ctx.store.query<UserProfile>(COLLECTIONS.users, { where: [['roles', 'array-contains', 'PLATFORM_ADMIN']], limit: 20 })).map((u) => u.uid);
  }
}

async function performAction(ctx: ServiceContext, e: DomainEvent, action: AutomationAction, key: string, s: ResolvedSubject) {
  switch (action.type) {
    case 'notify': {
      const uids = await recipients(ctx, action.recipient, s);
      for (const uid of uids) {
        await notify(ctx, { recipientUid: uid, template: action.template, channels: action.channels, idempotencyKey: `${key}:${uid}`, subject: s });
      }
      return;
    }
    case 'create_task': {
      const agentId = s.viewing?.agentId ?? s.lead?.assignedAgentId;
      if (!agentId) return; // nobody to own it; lead is in a queue
      const now = ctx.now();
      const due = s.viewing && action.taskType === 'VIEWING_PREPARATION'
        ? new Date(new Date(s.viewing.startsAt).getTime() - action.dueInMinutes * 60_000)
        : new Date(now.getTime() + action.dueInMinutes * 60_000);
      const task: CrmTask = {
        id: newId('tsk'), leadId: s.lead?.id ?? null, agencyId: s.lead?.agencyId ?? s.viewing?.agencyId ?? null, assigneeAgentId: agentId,
        type: action.taskType as CrmTask['type'], title: action.title, notes: null, priority: action.priority as CrmTask['priority'], status: 'OPEN',
        dueAt: due.toISOString(), reminderAt: null, completedAt: null, sourceKey: key, createdBy: 'system', createdAt: now.toISOString(), updatedAt: now.toISOString(),
      };
      // Task id derived from the execution key makes creation idempotent even if the execution record write fails.
      task.id = `tsk_auto_${key.replace(/[^A-Za-z0-9_]/g, '_')}`.slice(0, 140);
      await ctx.store.create(COLLECTIONS.crmTasks, task.id, task).catch((err) => {
        if (!(err instanceof DomainError && err.code === 'CONFLICT')) throw err;
      });
      return;
    }
    case 'escalate_lead':
      if (s.lead) await ctx.store.update(COLLECTIONS.leads, s.lead.id, { escalated: true, updatedAt: ctx.now().toISOString() });
      return;
    case 'schedule_event':
      // Scheduled events are produced by the cron sweeps (viewing reminders, lead SLA) rather than stored timers.
      return;
  }
}

export async function runAutomationForEvent(ctx: ServiceContext, e: DomainEvent) {
  const rules = rulesForEvent(await loadRules(ctx), e);
  if (rules.length === 0) return;
  const subject = await resolve(ctx, e);
  for (const rule of rules) {
    for (const [i, action] of rule.actions.entries()) {
      const key = executionKey(rule.id, e.id, i);
      const existing = await ctx.store.get<AutomationExecution>(COLLECTIONS.automationExecutions, key);
      if (existing && (existing.status === 'SUCCEEDED' || existing.status === 'SKIPPED' || existing.attempts >= rule.maxAttempts)) continue;
      const now = ctx.now().toISOString();
      const attempts = (existing?.attempts ?? 0) + 1;
      try {
        await performAction(ctx, e, action, key, subject);
        await ctx.store.set<AutomationExecution>(COLLECTIONS.automationExecutions, key, {
          id: key, ruleId: rule.id, eventId: e.id, actionIndex: i, status: 'SUCCEEDED', attempts, lastError: null, nextAttemptAt: null, createdAt: existing?.createdAt ?? now, updatedAt: now,
        });
      } catch (err) {
        const backoff = Math.min(60, 2 ** attempts) * 60_000;
        await ctx.store.set<AutomationExecution>(COLLECTIONS.automationExecutions, key, {
          id: key, ruleId: rule.id, eventId: e.id, actionIndex: i, status: attempts >= rule.maxAttempts ? 'FAILED' : 'PENDING', attempts,
          lastError: (err as Error).message.slice(0, 500), nextAttemptAt: new Date(ctx.now().getTime() + backoff).toISOString(), createdAt: existing?.createdAt ?? now, updatedAt: now,
        });
        if (attempts < rule.maxAttempts) throw err; // keeps the event undispatched for the outbox sweep
      }
    }
  }
}
