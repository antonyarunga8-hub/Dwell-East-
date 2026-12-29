import { DEFAULT_AUTOMATION_RULES, DomainError, type Actor, type AutomationExecution, type AutomationRule } from '@dwell-east/domain';
import { requirePermission } from '@dwell-east/permissions';
import type { automationRuleUpdateSchema, z } from '@dwell-east/validation';
import type { ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';
import { auditEntry, auditTx } from './audit';
import { loadRules } from './automation';

export async function automationOverview(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'crm:configure');
  const [rules, problems] = await Promise.all([
    loadRules(ctx),
    ctx.store.query<AutomationExecution>(COLLECTIONS.automationExecutions, { where: [['status', 'in', ['FAILED', 'PENDING']]], orderBy: [['updatedAt', 'desc']], limit: 50 }),
  ]);
  return { rules, problems };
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
      if (a?.type === 'create_task' && patch.dueInMinutes) a.dueInMinutes = patch.dueInMinutes;
      else if (a?.type === 'notify' && patch.channels) a.channels = [...new Set(patch.channels)];
      else throw new DomainError('VALIDATION_FAILED', 'That setting does not apply to this rule');
    }
    const next: AutomationRule = { ...before, enabled: input.enabled, actions };
    tx.set(COLLECTIONS.automationRules, id, next);
    auditTx(tx, auditEntry(ctx, actor, 'automation.rule_changed', { kind: 'automation_rule', id }, { before, after: next }));
    return next;
  });
}
