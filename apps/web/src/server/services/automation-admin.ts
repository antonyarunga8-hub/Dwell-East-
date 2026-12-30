import { DEFAULT_AUTOMATION_RULES, DomainError, type Actor, type AutomationExecution, type AutomationRule, type DomainEvent } from '@dwell-east/domain';
import { requirePermission } from '@dwell-east/permissions';
import type { automationPauseSchema, automationRuleUpdateSchema, z } from '@dwell-east/validation';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Where } from '../store/types';
import { auditEntry, auditTx } from './audit';
import { automationPause, loadRules, PAUSE_ID, type AutomationPause } from './automation';
import { dispatchEvents } from './events';

export async function automationOverview(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'crm:configure');
  const [rules, problems, pause, waiting] = await Promise.all([
    loadRules(ctx),
    ctx.store.query<AutomationExecution>(COLLECTIONS.automationExecutions, { where: [['status', 'in', ['FAILED', 'PENDING']]], orderBy: [['updatedAt', 'desc']], limit: 50 }),
    automationPause(ctx),
    ctx.store.count(COLLECTIONS.domainEvents, [['dispatched', '==', false]]),
  ]);
  const latest = await Promise.all(rules.map((r) => ctx.store.query<AutomationExecution>(COLLECTIONS.automationExecutions, { where: [['ruleId', '==', r.id]], orderBy: [['updatedAt', 'desc']], limit: 1 })));
  return { rules, problems, pause: pause?.paused ? pause : null, waiting, last: Object.fromEntries(latest.flat().map((x) => [x.ruleId, x])) };
}

/** What automation has actually done, newest first. */
export async function automationRuns(ctx: ServiceContext, actor: Actor, q: { ruleId?: string; status?: AutomationExecution['status'] }) {
  requirePermission(actor, 'crm:configure');
  const where: Where[] = [...(q.ruleId ? [['ruleId', '==', q.ruleId] as Where] : []), ...(q.status ? [['status', '==', q.status] as Where] : [])];
  return ctx.store.query<AutomationExecution>(COLLECTIONS.automationExecutions, { where, orderBy: [['updatedAt', 'desc']], limit: 100 });
}

/** Stop or restart all automation. Nothing is lost: events wait and run after it is resumed. */
export async function pauseAutomation(ctx: ServiceContext, actor: Actor, input: z.infer<typeof automationPauseSchema>) {
  requirePermission(actor, 'crm:configure');
  await ctx.store.transaction(async (tx) => {
    const before = await tx.get<AutomationPause>(COLLECTIONS.settings, PAUSE_ID);
    tx.set<AutomationPause>(COLLECTIONS.settings, PAUSE_ID, { paused: input.paused, reason: input.paused ? input.reason : null, byUid: actor.uid, at: ctx.now().toISOString() });
    auditTx(tx, auditEntry(ctx, actor, input.paused ? 'automation.paused' : 'automation.resumed', { kind: 'automation', id: PAUSE_ID }, { before: before?.paused ?? false, after: { paused: input.paused, reason: input.reason } }));
  });
  return automationOverview(ctx, actor);
}

/** Give a failed step a fresh set of attempts. Steps that already succeeded are not repeated. */
export async function retryExecution(ctx: ServiceContext, actor: Actor, id: string) {
  requirePermission(actor, 'crm:configure');
  const event = await ctx.store.transaction(async (tx) => {
    const x = await tx.get<AutomationExecution>(COLLECTIONS.automationExecutions, id);
    if (!x || x.status !== 'FAILED') throw new DomainError('NOT_FOUND', 'No failed step with this id');
    const ev = await tx.get<DomainEvent>(COLLECTIONS.domainEvents, x.eventId);
    if (!ev) throw new DomainError('NOT_FOUND', 'The original event no longer exists');
    tx.update(COLLECTIONS.automationExecutions, id, { status: 'PENDING', attempts: 0, updatedAt: ctx.now().toISOString() });
    tx.update(COLLECTIONS.domainEvents, ev.id, { dispatched: false });
    auditTx(tx, auditEntry(ctx, actor, 'automation.retried', { kind: 'automation_rule', id: x.ruleId }, { after: { execution: id } }));
    return ev;
  });
  await dispatchEvents(ctx, [event]);
  return ctx.store.get<AutomationExecution>(COLLECTIONS.automationExecutions, id);
}

/** Admins can switch a rule off and change its delay or channels. Triggers, recipients and wording stay in code. */
export async function updateRule(ctx: ServiceContext, actor: Actor, id: string, input: z.infer<typeof automationRuleUpdateSchema>) {
  requirePermission(actor, 'crm:configure');
  const base = DEFAULT_AUTOMATION_RULES.find((r) => r.id === id);
  if (!base) throw new DomainError('NOT_FOUND', 'Rule not found');
  return ctx.store.transaction(async (tx) => {
    const before = (await tx.get<AutomationRule>(COLLECTIONS.automationRules, id)) ?? base;
    const actions = before.actions.map((a) => ({ ...a }));
    for (const patch of input.actions) {
      const a = actions[patch.index];
      if ((a?.type === 'create_task' || a?.type === 'create_marketing_task') && patch.dueInMinutes) a.dueInMinutes = patch.dueInMinutes;
      else if (a?.type === 'notify' && patch.channels) a.channels = [...new Set(patch.channels)];
      else throw new DomainError('VALIDATION_FAILED', 'That setting does not apply to this rule');
    }
    const next: AutomationRule = { ...before, enabled: input.enabled, actions };
    tx.set(COLLECTIONS.automationRules, id, next);
    auditTx(tx, auditEntry(ctx, actor, 'automation.rule_changed', { kind: 'automation_rule', id }, { before, after: next }));
    return next;
  });
}
