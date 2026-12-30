import { mkdirSync, writeFileSync } from 'node:fs';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AUTOMATION_RULES, describeAction, type AutomationExecution, type AutomationRule, type Campaign, type DomainEvent, type Lead, type Notification, type Payment, type Viewing } from '@dwell-east/domain';
import { makeHarness, seedAgency, seedAgent, seedUser, validListing } from './harness';
import { retryExecution } from '../services/automation-admin';
import { dispatchEvents, sweepOutbox } from '../services/events';
import { createProperty } from '../services/properties';
import { COLLECTIONS } from '../store/types';

/**
 * Every built-in rule, one at a time, with all other rules switched off. Synthetic records, in-memory store, no outside
 * provider: email, WhatsApp and push are recorded as skipped, which is what the app does without credentials.
 */
let h: ReturnType<typeof makeHarness>;
const AT = '2027-03-01T06:00:00.000Z';
const evidence: string[] = [];

/** Who must be told, by recipient type, in the world below. */
const WHO = { assigned_agent: 'ua', customer: 'cust', agency_admins: 'aadmin', platform_admins: 'padmin', sourcing_managers: 'smgr', marketing_managers: 'mmgr', subject_user: 'person' } as const;
const MADE = { notify: COLLECTIONS.notifications, create_task: COLLECTIONS.crmTasks, create_marketing_task: COLLECTIONS.marketingTasks, create_landing_page: COLLECTIONS.cmsDocuments, save_campaign_report: COLLECTIONS.campaignReports, escalate_lead: COLLECTIONS.leads, schedule_event: COLLECTIONS.domainEvents } as const;

async function world(rule: AutomationRule) {
  h = makeHarness();
  await seedAgency(h.ctx, 'agency1');
  const agent = await seedAgent(h.ctx, 'ua', 'agentA', 'agency1');
  await seedUser(h.ctx, 'cust', ['CUSTOMER']);
  await seedUser(h.ctx, 'aadmin', ['AGENCY_ADMIN'], { agencyId: 'agency1' });
  await seedUser(h.ctx, 'padmin', ['PLATFORM_ADMIN']);
  await seedUser(h.ctx, 'smgr', ['SOURCING_MANAGER']);
  await seedUser(h.ctx, 'mmgr', ['MARKETING_MANAGER']);
  await seedUser(h.ctx, 'person', ['CUSTOMER']);
  for (const r of DEFAULT_AUTOMATION_RULES) await h.store.set(COLLECTIONS.automationRules, r.id, { ...r, enabled: r.id === rule.id });
  const p = await createProperty(h.ctx, agent, validListing);
  await h.store.update(COLLECTIONS.properties, p.id, { status: 'AVAILABLE' });
  const stamp = { createdAt: AT, updatedAt: AT };
  const lead: Lead = { id: 'lead1', dedupKey: null, customerUid: 'cust', name: 'Test customer', email: 'c@test.invalid', phone: null, stage: 'NEW', stageEnteredAt: AT, source: 'WEBSITE' as Lead['source'], campaign: null, propertyIds: [p.id], primaryPropertyId: p.id, agencyId: 'agency1', assignedAgentId: 'agentA', score: 0, scoreBand: 'COLD', lostReason: null, escalated: false, lastActivityAt: AT, ...stamp };
  const viewing: Viewing = { id: 'view1', propertyId: p.id, leadId: 'lead1', agentId: 'agentA', agencyId: 'agency1', customerUid: 'cust', customerName: 'Test customer', customerPhone: null, customerEmail: null, startsAt: '2027-03-03T06:00:00.000Z', endsAt: '2027-03-03T06:30:00.000Z', status: 'CONFIRMED', outcome: null, outcomeNotes: null, ...stamp };
  const payment: Payment = { paymentId: 'pay1', idempotencyKey: 'k', customerUid: 'cust', purpose: 'VIEWING_DEPOSIT' as Payment['purpose'], propertyId: p.id, viewingId: 'view1', agencyId: 'agency1', agentId: 'agentA', amountMinor: 100, currency: 'KES', msisdn: '254700000000', status: 'PENDING' as Payment['status'], provider: 'DARAJA', providerEnv: 'sandbox', merchantRequestId: null, checkoutRequestId: null, mpesaReceiptNumber: null, failureReason: null, initiatedAt: AT, completedAt: null, updatedAt: AT };
  const campaign: Campaign = { id: 'cmp_test', name: 'Test campaign', code: 'test', objective: 'AWARENESS', channels: ['FACEBOOK'], audience: 'Test', budgetMinor: 0, startsOn: '2027-03-01', endsOn: '2027-03-31', landingPath: '/properties', status: 'DRAFT', ownerUid: 'mmgr', approvedBy: null, reviewNote: null, ...stamp };
  await h.store.set(COLLECTIONS.leads, lead.id, lead);
  await h.store.set(COLLECTIONS.viewings, viewing.id, viewing);
  await h.store.set(COLLECTIONS.payments, payment.paymentId, payment);
  await h.store.set(COLLECTIONS.campaigns, campaign.id, campaign);
  return { p, agent };
}
async function fire(rule: AutomationRule, propertyId: string, data: Record<string, unknown> = {}) {
  const kind = rule.trigger.split('.')[0]!;
  const subject = { lead: { kind: 'lead', id: 'lead1' }, viewing: { kind: 'viewing', id: 'view1' }, payment: { kind: 'payment', id: 'pay1' }, property: { kind: 'property', id: propertyId } }[kind] ?? (rule.trigger.includes('campaign') ? { kind: 'campaign', id: 'cmp_test' } : { kind, id: 'thing1' });
  const e: DomainEvent = { id: `evt_${rule.id}`, type: rule.trigger, occurredAt: AT, actorUid: 'system', subject, data: { uid: 'person', name: 'Test thing', wantsLandingPage: true, ...data } };
  await h.store.set(COLLECTIONS.domainEvents, e.id, { ...e, dispatched: false });
  await dispatchEvents(h.ctx, [e]);
  return e;
}
const runs = () => h.store.query<AutomationExecution>(COLLECTIONS.automationExecutions, { limit: 100 });
const made = async (rule: AutomationRule) => { const out: Record<string, number> = {}; for (const a of rule.actions) out[a.type] = await h.store.count(MADE[a.type]); return out; };
/** The store refuses to write the rule’s results, as in an outage. */
function outage() {
  const targets = new Set<string>(Object.values(MADE).filter((c) => c !== COLLECTIONS.domainEvents));
  const down = () => { throw new Error('store down'); };
  const real = { create: h.store.create.bind(h.store), set: h.store.set.bind(h.store) };
  const spies = [
    vi.spyOn(h.store, 'create').mockImplementation(async (c: string, id: string, d: object) => (targets.has(c) ? down() : real.create(c, id, d))),
    vi.spyOn(h.store, 'set').mockImplementation(async (c: string, id: string, d: object) => (targets.has(c) ? down() : real.set(c, id, d))),
    vi.spyOn(h.store, 'transaction').mockImplementation(async () => down()),
  ];
  return () => spies.forEach((s) => s.mockRestore());
}

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });

it('covers all 31 built-in rules', () => {
  expect(DEFAULT_AUTOMATION_RULES).toHaveLength(31);
  expect(new Set(DEFAULT_AUTOMATION_RULES.map((r) => r.id)).size).toBe(31);
});

describe.each(DEFAULT_AUTOMATION_RULES.map((r) => [r.id, r] as const))('%s', (_id, rule) => {
  it('runs on its trigger, once, leaves a record, recovers from a failure and stops when switched off', async () => {
    // Trigger and actions
    let w = await world(rule);
    const e = await fire(rule, w.p.id);
    const log = await runs();
    expect(log.map((x) => [x.ruleId, x.actionIndex, x.status, x.attempts, x.trigger]).sort()).toEqual(rule.actions.map((_, i) => [rule.id, i, 'SUCCEEDED', 1, rule.trigger]).sort());
    for (const a of rule.actions) {
      if (a.type === 'notify') {
        const rows = await h.store.query<Notification>(COLLECTIONS.notifications, { where: [['template', '==', a.template], ['recipientUid', '==', WHO[a.recipient]]] });
        expect(rows.map((n) => n.channel).sort()).toEqual([...a.channels].sort());
        expect(rows.find((n) => n.channel === 'IN_APP')?.status).toBe('DELIVERED');
        // Nothing is reported as sent on a channel that has no provider.
        expect(rows.filter((n) => n.channel !== 'IN_APP').every((n) => n.status === 'SKIPPED')).toBe(true);
        expect(rows.every((n) => n.title !== 'Dwell East update' && !/undefined|null/.test(n.title + n.body))).toBe(true);
      } else expect(await h.store.count(MADE[a.type])).toBe(1);
    }
    expect((await h.store.get<{ dispatched: boolean }>(COLLECTIONS.domainEvents, e.id))!.dispatched).toBe(true);
    // The same event again
    const first = await made(rule);
    await dispatchEvents(h.ctx, [e]);
    expect(await made(rule)).toEqual(first);
    expect((await runs()).every((x) => x.attempts === 1)).toBe(true);

    // Failure, then recovery by the outbox
    w = await world(rule);
    let restore = outage();
    const f = await fire(rule, w.p.id);
    expect((await runs())[0]).toMatchObject({ status: 'PENDING', attempts: 1 });
    expect((await runs())[0]!.lastError).toMatch(/store down/);
    expect((await h.store.get<{ dispatched: boolean }>(COLLECTIONS.domainEvents, f.id))!.dispatched).toBe(false);
    restore();
    await sweepOutbox(h.ctx);
    expect((await runs()).every((x) => x.status === 'SUCCEEDED')).toBe(true);
    expect((await runs()).find((x) => x.actionIndex === 0)!.attempts).toBe(2);
    expect(await made(rule)).toEqual(first);

    // Failure that lasts: it stops, says so, and a person can start it again
    w = await world(rule);
    restore = outage();
    await fire(rule, w.p.id);
    for (let i = 0; i < 12; i++) await sweepOutbox(h.ctx);
    const failed = await runs();
    expect(failed.map((x) => [x.status, x.attempts])).toEqual(rule.actions.map(() => ['FAILED', rule.maxAttempts]));
    restore();
    const admin = await seedUser(h.ctx, 'padmin', ['PLATFORM_ADMIN']);
    for (const x of failed) expect((await retryExecution(h.ctx, admin, x.id))!.status).toBe('SUCCEEDED');
    expect(await made(rule)).toEqual(first);

    // Conditions, and the off switch
    for (const c of rule.conditions) {
      w = await world(rule);
      await fire(rule, w.p.id, { [c.field]: 'something else' });
      expect(await runs()).toHaveLength(0);
    }
    w = await world(rule);
    await h.store.set(COLLECTIONS.automationRules, rule.id, { ...rule, enabled: false });
    await fire(rule, w.p.id);
    expect(await runs()).toHaveLength(0);

    evidence.push(`| ${evidence.length + 1} | ${rule.name}<br>\`${rule.id}\` | \`${rule.trigger}\`${rule.conditions.map((c) => ` when \`${c.field}\` ${c.op} \`${String(c.value)}\``).join('')} | ${rule.actions.map((a) => `${describeAction(a)}${a.type === 'notify' ? ` (${a.channels.join(', ')})` : ''}`).join('<br>')} | Pass | Pass | Pass, on attempt 2 | Pass, after ${rule.maxAttempts} | Pass |`);
  });
});

afterAll(() => {
  if (!process.env.RULE_EVIDENCE || evidence.length !== DEFAULT_AUTOMATION_RULES.length) return;
  mkdirSync('../../documentation/testing', { recursive: true });
  writeFileSync('../../documentation/testing/automation-rule-evidence.md', `# Automation rule evidence

Written by \`automation-rules.test.ts\` only when every rule passes. To make it again, run this in \`apps/web\` with \`RULE_EVIDENCE=1\` set: \`pnpm vitest run src/server/__tests__/automation-rules.test.ts\`.

What this proves: each rule was run alone against synthetic records in the in-memory store. What it does not prove: delivery by email, WhatsApp or push. Those channels had no provider in the test and were recorded as skipped.

- **Runs**: the trigger produced every action, for the right person, with a log entry for each step.
- **Repeat**: the same event a second time added nothing.
- **Recovers**: after a failed write, the outbox finished it without duplicates.
- **Gives up**: a lasting failure stopped at the limit, was marked failed, and an administrator’s retry worked.
- **Off**: a disabled rule, or one whose condition was not met, did nothing.

| # | Rule | Trigger | Actions | Runs | Repeat | Recovers | Gives up | Off |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
${evidence.join('\n')}
`);
});
