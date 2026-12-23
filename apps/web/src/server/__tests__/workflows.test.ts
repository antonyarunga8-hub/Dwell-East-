import { beforeEach, describe, expect, it } from 'vitest';
import type { Actor, Lead, Notification, CrmTask, Payment, PaymentEvent, Viewing, AuditLog } from '@dwell-east/domain';
import { propertySearchSchema } from '@dwell-east/validation';
import { makeHarness, seedAgency, seedAgent, seedUser, validListing } from './harness';
import { COLLECTIONS } from '../store/types';
import { changePropertyStatus, createProperty, getPublicPropertyDetail, moderateProperty, updateProperty } from '../services/properties';
import { searchProperties } from '../services/search';
import { agentDashboard, assignLead, changeLeadStage, getLeadDetail, listLeads, logActivity, submitEnquiry, escalateOverdueLeads } from '../services/crm';
import { actOnViewing, requestViewing, sendViewingReminders } from '../services/viewings';
import { getPaymentForActor, initiatePayment, processDarajaCallback, reconcilePayment, sweepPendingPayments, updatePaymentSettings } from '../services/payments';
import { createDocument, getPublished, publishScheduled, runWorkflow, saveDraft, listRevisions } from '../services/cms';
import { acceptInvitation, agencyMembers, inviteMember } from '../services/agencies';
import { createTicket, listTickets, updateTicket } from '../services/support';

let h: ReturnType<typeof makeHarness>;
let admin: Actor, agentA: Actor, agentB: Actor, agencyAdmin: Actor, customer: Actor, otherAgencyAdmin: Actor;

async function publishListing(agent: Actor, overrides: Partial<typeof validListing> = {}) {
  const p = await createProperty(h.ctx, agent, { ...validListing, ...overrides });
  await changePropertyStatus(h.ctx, agent, p.id, 'PENDING_REVIEW');
  return moderateProperty(h.ctx, admin, p.id, { decision: 'APPROVE', verification: 'UNCHANGED' });
}

beforeEach(async () => {
  h = makeHarness();
  admin = await seedUser(h.ctx, 'admin', ['PLATFORM_ADMIN']);
  await seedAgency(h.ctx, 'agency1');
  await seedAgency(h.ctx, 'agency2');
  agentA = await seedAgent(h.ctx, 'ua', 'agentA', 'agency1');
  agentB = await seedAgent(h.ctx, 'ub', 'agentB', 'agency1');
  agencyAdmin = await seedAgent(h.ctx, 'uadm', 'agentAdm', 'agency1', ['CUSTOMER', 'AGENT', 'AGENCY_ADMIN']);
  otherAgencyAdmin = await seedAgent(h.ctx, 'ux', 'agentX', 'agency2', ['CUSTOMER', 'AGENT', 'AGENCY_ADMIN']);
  customer = await seedUser(h.ctx, 'cust', ['CUSTOMER'], { phone: '254722000000' });
});

describe('Test D — property listing lifecycle', () => {
  it('runs submit → review → approve → search → enquiry → rented → hidden', async () => {
    const draft = await createProperty(h.ctx, agentA, validListing);
    expect(draft.status).toBe('DRAFT');
    expect(await getPublicPropertyDetail(h.ctx, draft.slug)).toBeNull();

    await expect(changePropertyStatus(h.ctx, agentA, draft.id, 'AVAILABLE')).rejects.toThrow(/cannot move/);
    await changePropertyStatus(h.ctx, agentA, draft.id, 'PENDING_REVIEW');
    await expect(moderateProperty(h.ctx, agentA, draft.id, { decision: 'APPROVE', verification: 'UNCHANGED' })).rejects.toThrow(/permission/);
    await expect(moderateProperty(h.ctx, agencyAdmin, draft.id, { decision: 'APPROVE', verification: 'UNCHANGED' })).rejects.toThrow(/permission/);
    const live = await moderateProperty(h.ctx, admin, draft.id, { decision: 'APPROVE', verification: 'UNCHANGED' });
    expect(live.status).toBe('AVAILABLE');
    expect(live.verification).toBe('UNVERIFIED');
    expect(h.revalidated).toContain(`property:${draft.id}`);
    expect(h.revalidated).toContain('location:kilimani');

    const found = await searchProperties(h.ctx, propertySearchSchema.parse({ location: 'kilimani', bedrooms: '2' }));
    expect(found.items.map((p) => p.id)).toEqual([draft.id]);
    expect(found.items[0]).not.toHaveProperty('ownerUid');
    const byText = await searchProperties(h.ctx, propertySearchSchema.parse({ q: 'yaya' }));
    expect(byText.total).toBe(1);

    const { leadId } = await submitEnquiry(h.ctx, null, { propertyId: draft.id, name: 'Test Customer', phone: '254733000000', message: 'Is it still available?', consentToContact: true, source: 'WEB_ENQUIRY' });
    expect((await h.store.get<Lead>(COLLECTIONS.leads, leadId))?.primaryPropertyId).toBe(draft.id);

    await expect(changePropertyStatus(h.ctx, agentB, draft.id, 'RENTED')).rejects.toThrow(/cannot change/);
    await changePropertyStatus(h.ctx, agentA, draft.id, 'RENTED');
    expect((await searchProperties(h.ctx, propertySearchSchema.parse({ location: 'kilimani' }))).total).toBe(0);
    const detail = await getPublicPropertyDetail(h.ctx, draft.slug);
    expect(detail?.property.status).toBe('RENTED');
    expect(detail?.agent?.phone).toBeUndefined();
    await expect(
      submitEnquiry(h.ctx, null, { propertyId: draft.id, name: 'X Y', phone: '254733000001', message: 'Still available?', consentToContact: true, source: 'WEB_ENQUIRY' }),
    ).rejects.toThrow(/no longer available/);

    const history = await h.store.query(COLLECTIONS.propertyStatusHistory, { where: [['propertyId', '==', draft.id]] });
    expect(history).toHaveLength(4);
  });

  it('sends live listings back to review on material edits', async () => {
    const live = await publishListing(agentA);
    const edited = await updateProperty(h.ctx, agentA, live.id, { ...validListing, title: 'Completely different headline for this unit' });
    expect(edited.status).toBe('PENDING_REVIEW');
    const priceOnly = await publishListing(agentA);
    expect((await updateProperty(h.ctx, agentA, priceOnly.id, { ...validListing, price: 80000 })).status).toBe('AVAILABLE');
  });

  it('rejects with a reason and notifies the agent honestly', async () => {
    const p = await createProperty(h.ctx, agentA, validListing);
    await changePropertyStatus(h.ctx, agentA, p.id, 'PENDING_REVIEW');
    const r = await moderateProperty(h.ctx, admin, p.id, { decision: 'REJECT', reason: 'Photos do not match the description', verification: 'UNCHANGED' });
    expect(r.rejectionReason).toBe('Photos do not match the description');
    const notes = await h.store.query<Notification>(COLLECTIONS.notifications, { where: [['recipientUid', '==', 'ua'], ['template', '==', 'listing_rejected']] });
    expect(notes.find((n) => n.channel === 'IN_APP')?.status).toBe('DELIVERED');
    expect(notes.find((n) => n.channel === 'EMAIL')?.status).toBe('SKIPPED');
  });

  it('only marks a listing VERIFIED with a recorded evidence note', async () => {
    const p = await createProperty(h.ctx, agentA, validListing);
    await changePropertyStatus(h.ctx, agentA, p.id, 'PENDING_REVIEW');
    await expect(moderateProperty(h.ctx, admin, p.id, { decision: 'APPROVE', verification: 'VERIFIED' })).rejects.toThrow(/evidence/);
    expect((await h.store.get<{ status: string }>(COLLECTIONS.properties, p.id))!.status).toBe('PENDING_REVIEW');
    const live = await moderateProperty(h.ctx, admin, p.id, { decision: 'APPROVE', verification: 'VERIFIED', evidenceNote: 'Title deed and signed owner mandate letter checked' });
    expect(live.verification).toBe('VERIFIED');
    expect(live.verificationEvidenceIds).toHaveLength(1);
    const rec = await h.store.get<{ reviewerUid: string; evidenceNote: string; decision: string }>(COLLECTIONS.verificationRecords, live.verificationEvidenceIds[0]!);
    expect(rec).toMatchObject({ reviewerUid: admin.uid, decision: 'VERIFIED', evidenceNote: 'Title deed and signed owner mandate letter checked' });
  });
});

describe('Test A — public enquiry to CRM', () => {
  it('creates, routes, notifies and records the lead', async () => {
    const p = await publishListing(agentA);
    const { leadId } = await submitEnquiry(h.ctx, null, {
      propertyId: p.id, name: 'Wanjiru Test', phone: '254712000000', email: 'w@test.invalid',
      message: 'I would like to know more about service charge and parking. '.repeat(2), consentToContact: true, source: 'WEB_ENQUIRY',
    });
    const lead = (await h.store.get<Lead>(COLLECTIONS.leads, leadId))!;
    expect(lead).toMatchObject({ stage: 'ASSIGNED', assignedAgentId: 'agentA', source: 'WEB_ENQUIRY', agencyId: 'agency1', primaryPropertyId: p.id });
    expect(lead.score).toBeGreaterThan(0);

    const inbox = await h.store.query<Notification>(COLLECTIONS.notifications, { where: [['recipientUid', '==', 'ua'], ['template', '==', 'lead_assigned'], ['channel', '==', 'IN_APP']] });
    expect(inbox).toHaveLength(1);
    const tasks = await h.store.query<CrmTask>(COLLECTIONS.crmTasks, { where: [['leadId', '==', leadId]] });
    expect(tasks.map((t) => t.title)).toContain('Make first contact');

    expect((await listLeads(h.ctx, agentA, { scope: 'mine' })).items.map((l) => l.id)).toContain(leadId);
    expect((await listLeads(h.ctx, agentB, { scope: 'mine' })).total).toBe(0);
    await expect(getLeadDetail(h.ctx, agentB, leadId)).rejects.toThrow(/not found/i);
    await expect(getLeadDetail(h.ctx, otherAgencyAdmin, leadId)).rejects.toThrow(/not found/i);

    await logActivity(h.ctx, agentA, leadId, { type: 'CALL', summary: 'Called, discussed parking', customerVisible: false });
    const detail = await getLeadDetail(h.ctx, agentA, leadId);
    expect(detail.lead.stage).toBe('CONTACTED');
    expect(detail.activities.map((a) => a.type)).toEqual(expect.arrayContaining(['ENQUIRY', 'ASSIGNMENT', 'CALL', 'STAGE_CHANGE']));

    const p2 = await publishListing(agentA, { title: 'Three bedroom apartment in Kilimani area' });
    const again = await submitEnquiry(h.ctx, null, { propertyId: p2.id, name: 'Wanjiru Test', phone: '254712000000', message: 'And this one too please?', consentToContact: true, source: 'WEB_ENQUIRY' });
    expect(again.leadId).toBe(leadId);
    expect((await h.store.get<Lead>(COLLECTIONS.leads, leadId))!.propertyIds).toEqual([p.id, p2.id]);

    expect((await agentDashboard(h.ctx, agencyAdmin)).openLeads).toBe(1);
  });

  it('falls back within the agency when the listing agent is unavailable', async () => {
    const p = await publishListing(agentA);
    await h.store.update(COLLECTIONS.agents, 'agentA', { acceptingLeads: false });
    const { leadId } = await submitEnquiry(h.ctx, null, { propertyId: p.id, name: 'Test Two', email: 't2@test.invalid', message: 'Hello, is this available?', consentToContact: true, source: 'WEB_ENQUIRY' });
    expect(['agentB', 'agentAdm']).toContain((await h.store.get<Lead>(COLLECTIONS.leads, leadId))!.assignedAgentId);
  });

  it('enforces stage rules, reassignment isolation and escalation', async () => {
    const p = await publishListing(agentA);
    await h.store.update(COLLECTIONS.agencies, 'agency1', { routing: { strategy: 'UNASSIGNED_QUEUE', fallback: 'UNASSIGNED_QUEUE', escalationMinutes: 30 } });
    const { leadId } = await submitEnquiry(h.ctx, null, { propertyId: p.id, name: 'Queue Test', email: 'q@test.invalid', message: 'Hello, is this available?', consentToContact: true, source: 'WEB_ENQUIRY' });
    expect((await h.store.get<Lead>(COLLECTIONS.leads, leadId))!.assignedAgentId).toBeNull();
    h.advance(31 * 60_000);
    expect(await escalateOverdueLeads(h.ctx)).toBe(1);
    expect(await escalateOverdueLeads(h.ctx)).toBe(0);
    expect((await h.store.query<Notification>(COLLECTIONS.notifications, { where: [['recipientUid', '==', 'uadm'], ['template', '==', 'lead_escalated']] })).length).toBeGreaterThan(0);

    await expect(assignLead(h.ctx, otherAgencyAdmin, leadId, 'agentX', 'steal')).rejects.toThrow();
    await expect(assignLead(h.ctx, agencyAdmin, leadId, 'agentX', 'cross agency')).rejects.toThrow();
    const assigned = await assignLead(h.ctx, agencyAdmin, leadId, 'agentB', 'Manual');
    expect(assigned).toMatchObject({ assignedAgentId: 'agentB', stage: 'ASSIGNED', escalated: false });
    await expect(changeLeadStage(h.ctx, agentB, leadId, 'CONVERTED')).rejects.toThrow(/cannot move/);
    await expect(changeLeadStage(h.ctx, agentB, leadId, 'LOST')).rejects.toThrow(/reason/);
    expect((await changeLeadStage(h.ctx, agentB, leadId, 'LOST', { lostReason: 'BUDGET_MISMATCH' })).lostReason).toBe('BUDGET_MISMATCH');
    const audits = await h.store.query<AuditLog>(COLLECTIONS.auditLogs, { where: [['resource.id', '==', leadId]] });
    expect(audits.map((a) => a.action)).toEqual(expect.arrayContaining(['lead.assigned', 'lead.stage_changed']));
  });
});

describe('Test B — viewing lifecycle', () => {
  it('books without double booking, confirms, reminds, completes and creates follow-up', async () => {
    const p = await publishListing(agentA);
    const { viewing, leadId } = await requestViewing(h.ctx, customer, { propertyId: p.id, startsAt: '2027-03-02T07:00:00.000Z', name: 'Test Customer', phone: '254722000000' });
    expect(viewing.status).toBe('REQUESTED');
    expect((await h.store.get<Lead>(COLLECTIONS.leads, leadId))!.stage).toBe('VIEWING_REQUESTED');

    const other = await seedUser(h.ctx, 'cust2', ['CUSTOMER']);
    await expect(requestViewing(h.ctx, other, { propertyId: p.id, startsAt: '2027-03-02T07:30:00.000Z', name: 'Other', phone: '254722000001' })).rejects.toThrow(/no longer available/);
    const races = await Promise.allSettled([
      requestViewing(h.ctx, other, { propertyId: p.id, startsAt: '2027-03-02T09:00:00.000Z', name: 'Race One', phone: '254722000011' }),
      requestViewing(h.ctx, other, { propertyId: p.id, startsAt: '2027-03-02T09:15:00.000Z', name: 'Race Two', phone: '254722000012' }),
    ]);
    expect(races.filter((r) => r.status === 'fulfilled')).toHaveLength(1);

    await expect(actOnViewing(h.ctx, customer, viewing.id, { action: 'CONFIRM' })).rejects.toThrow(/Only the agent/);
    await expect(actOnViewing(h.ctx, agentB, viewing.id, { action: 'CONFIRM' })).rejects.toThrow(/not found/i);
    await actOnViewing(h.ctx, agentA, viewing.id, { action: 'CONFIRM' });
    expect((await h.store.get<Lead>(COLLECTIONS.leads, leadId))!.stage).toBe('VIEWING_SCHEDULED');
    const confirmations = await h.store.query<Notification>(COLLECTIONS.notifications, { where: [['recipientUid', '==', 'cust'], ['template', '==', 'viewing_confirmed']] });
    expect(confirmations.some((n) => n.channel === 'IN_APP' && n.status === 'DELIVERED')).toBe(true);

    // Viewing is 25h away: outside the 24h reminder window, so nothing is sent yet.
    expect(await sendViewingReminders(h.ctx)).toBe(0);
    h.setNow('2027-03-01T12:00:00.000Z');
    expect(await sendViewingReminders(h.ctx)).toBe(1);
    expect(await sendViewingReminders(h.ctx)).toBe(0); // idempotent: one reminder per viewing
    const reminders = await h.store.query<Notification>(COLLECTIONS.notifications, { where: [['recipientUid', '==', 'cust'], ['template', '==', 'viewing_reminder']] });
    expect(reminders.length).toBeGreaterThan(0);

    await expect(actOnViewing(h.ctx, agentA, viewing.id, { action: 'COMPLETE', outcome: 'INTERESTED' })).rejects.toThrow(/after it starts/);
    h.setNow('2027-03-02T08:00:00.000Z');
    await actOnViewing(h.ctx, agentA, viewing.id, { action: 'COMPLETE', outcome: 'INTERESTED', notes: 'Liked the kitchen' });
    expect((await h.store.get<Lead>(COLLECTIONS.leads, leadId))!.stage).toBe('VIEWING_COMPLETED');
    const followUps = await h.store.query<CrmTask>(COLLECTIONS.crmTasks, { where: [['leadId', '==', leadId], ['title', '==', 'Follow up after viewing']] });
    expect(followUps).toHaveLength(1);
    const mine = await h.store.query<Viewing>(COLLECTIONS.viewings, { where: [['customerUid', '==', 'cust'], ['id', '==', viewing.id]] });
    expect(mine[0]!.status).toBe('COMPLETED');
  });

  it('frees the slot when a customer cancels', async () => {
    const p = await publishListing(agentA);
    const { viewing } = await requestViewing(h.ctx, customer, { propertyId: p.id, startsAt: '2027-03-02T07:00:00.000Z', name: 'Test', phone: '254722000000' });
    await actOnViewing(h.ctx, customer, viewing.id, { action: 'CANCEL', reason: 'Plans changed' });
    const again = await requestViewing(h.ctx, customer, { propertyId: p.id, startsAt: '2027-03-02T07:00:00.000Z', name: 'Test', phone: '254722000000' });
    expect(again.viewing.status).toBe('REQUESTED');
  });
});

describe('Test E — M-Pesa', () => {
  const success = (checkout: string, receipt: string, amount: number) => ({
    Body: {
      stkCallback: {
        MerchantRequestID: 'mr', CheckoutRequestID: checkout, ResultCode: 0, ResultDesc: 'The service request is processed successfully.',
        CallbackMetadata: { Item: [{ Name: 'Amount', Value: amount }, { Name: 'MpesaReceiptNumber', Value: receipt }, { Name: 'TransactionDate', Value: 20270301101010 }, { Name: 'PhoneNumber', Value: 254722000000 }] },
      },
    },
  });
  async function setup() {
    const p = await publishListing(agentA);
    const { viewing } = await requestViewing(h.ctx, customer, { propertyId: p.id, startsAt: '2027-03-02T07:00:00.000Z', name: 'Test', phone: '254722000000' });
    return { p, viewing };
  }

  it('refuses when deposit amounts are not approved', async () => {
    const { p, viewing } = await setup();
    await expect(initiatePayment(h.ctx, customer, { purpose: 'VIEWING_DEPOSIT', propertyId: p.id, viewingId: viewing.id, phone: '254722000000', idempotencyKey: crypto.randomUUID() })).rejects.toThrow(/not been approved/);
  });

  it('refuses when payments are disabled', async () => {
    const off = makeHarness({ PAYMENTS_ENABLED: 'false' });
    await expect(initiatePayment(off.ctx, { uid: 'x', roles: ['CUSTOMER'] }, { purpose: 'VIEWING_DEPOSIT', propertyId: 'p', phone: '254722000000', idempotencyKey: crypto.randomUUID() })).rejects.toThrow(/not yet enabled/);
  });

  it('initiates idempotently, confirms only via callback, ignores duplicates', async () => {
    const su = await seedUser(h.ctx, 'super', ['SUPER_ADMIN']);
    await updatePaymentSettings(h.ctx, su, { viewingDepositMinor: 150_000, reservationDepositMinor: null });
    const { p, viewing } = await setup();
    const key = crypto.randomUUID();
    const input = { purpose: 'VIEWING_DEPOSIT' as const, propertyId: p.id, viewingId: viewing.id, phone: '254722000000', idempotencyKey: key };
    const first = await initiatePayment(h.ctx, customer, input);
    expect(first.status).toBe('PENDING');
    const retry = await initiatePayment(h.ctx, customer, input);
    expect(retry.paymentId).toBe(first.paymentId);
    expect(h.daraja.pushes).toHaveLength(1);
    expect(h.daraja.pushes[0]!.amount).toBe(1500);

    const payment = (await h.store.get<Payment>(COLLECTIONS.payments, first.paymentId))!;
    expect(payment.checkoutRequestId).toBe('ws_CO_TEST_1');
    expect(payment.paymentId).not.toBe(payment.checkoutRequestId);

    expect((await processDarajaCallback(h.ctx, success('ws_CO_TEST_1', 'TLK1ABC2DE', 1500))).outcome).toBe('SUCCESSFUL');
    expect((await processDarajaCallback(h.ctx, success('ws_CO_TEST_1', 'TLK1ABC2DE', 1500))).outcome).toBe('DUPLICATE');
    const paid = (await h.store.get<Payment>(COLLECTIONS.payments, first.paymentId))!;
    expect(paid).toMatchObject({ status: 'SUCCESSFUL', mpesaReceiptNumber: 'TLK1ABC2DE', checkoutRequestId: 'ws_CO_TEST_1' });
    expect(await h.store.count(COLLECTIONS.paymentReceipts)).toBe(1);
    const credits = await h.store.query<PaymentEvent>(COLLECTIONS.paymentEvents, { where: [['paymentId', '==', first.paymentId], ['type', '==', 'STATUS_CHANGED'], ['to', '==', 'SUCCESSFUL']] });
    expect(credits).toHaveLength(1);
    const confirmed = await h.store.query<Notification>(COLLECTIONS.notifications, { where: [['template', '==', 'payment_confirmed'], ['channel', '==', 'IN_APP']] });
    expect(confirmed.map((n) => n.recipientUid).sort()).toEqual(['cust', 'ua']);

    expect(await getPaymentForActor(h.ctx, customer, first.paymentId)).not.toHaveProperty('events');
    expect(await getPaymentForActor(h.ctx, admin, first.paymentId)).toHaveProperty('events');
    await expect(getPaymentForActor(h.ctx, agentB, first.paymentId)).rejects.toThrow(/not found/i);
  });

  it('flags mismatches; handles cancel, unmatched, malformed and timeout', async () => {
    const su = await seedUser(h.ctx, 'super', ['SUPER_ADMIN']);
    await updatePaymentSettings(h.ctx, su, { viewingDepositMinor: 150_000, reservationDepositMinor: 500_000 });
    const { p, viewing } = await setup();
    const a = await initiatePayment(h.ctx, customer, { purpose: 'VIEWING_DEPOSIT', propertyId: p.id, viewingId: viewing.id, phone: '254722000000', idempotencyKey: crypto.randomUUID() });
    expect((await processDarajaCallback(h.ctx, success('ws_CO_TEST_1', 'TLK1ABC2DE', 1))).outcome).toBe('RECONCILIATION_REQUIRED');

    const b = await initiatePayment(h.ctx, customer, { purpose: 'RESERVATION_DEPOSIT', propertyId: p.id, phone: '254722000000', idempotencyKey: crypto.randomUUID() });
    const cancel = { Body: { stkCallback: { MerchantRequestID: 'm', CheckoutRequestID: 'ws_CO_TEST_2', ResultCode: 1032, ResultDesc: 'Request cancelled by user' } } };
    expect((await processDarajaCallback(h.ctx, cancel)).outcome).toBe('CANCELLED');
    expect((await processDarajaCallback(h.ctx, success('ws_CO_TEST_2', 'TLK9ZZZ9ZZ', 5000))).outcome).toBe('IGNORED');

    expect((await processDarajaCallback(h.ctx, success('ws_CO_UNKNOWN', 'TLK0000000', 10))).outcome).toBe('UNMATCHED');
    expect((await processDarajaCallback(h.ctx, { nonsense: true })).outcome).toBe('MALFORMED');

    const c = await initiatePayment(h.ctx, customer, { purpose: 'RESERVATION_DEPOSIT', propertyId: p.id, phone: '254722000000', idempotencyKey: crypto.randomUUID() });
    h.advance(10 * 60_000);
    expect(await sweepPendingPayments(h.ctx)).toBe(1);
    expect((await h.store.get<Payment>(COLLECTIONS.payments, c.paymentId))!.status).toBe('EXPIRED');
    expect((await processDarajaCallback(h.ctx, success('ws_CO_TEST_3', 'TLK3CCC3CC', 5000))).outcome).toBe('RECONCILIATION_REQUIRED');

    await expect(reconcilePayment(h.ctx, agentA, a.paymentId, { resolution: 'SUCCESSFUL', receipt: 'TLK1ABC2DE', note: 'x' })).rejects.toThrow(/permission/);
    await reconcilePayment(h.ctx, admin, a.paymentId, { resolution: 'FAILED', note: 'Customer paid wrong amount; refunded by finance' });
    expect((await h.store.get<Payment>(COLLECTIONS.payments, a.paymentId))!.status).toBe('FAILED');
    expect((await h.store.get<Payment>(COLLECTIONS.payments, b.paymentId))!.status).toBe('CANCELLED');
  });

  it('marks STK failures as FAILED without crediting', async () => {
    const su = await seedUser(h.ctx, 'super', ['SUPER_ADMIN']);
    await updatePaymentSettings(h.ctx, su, { viewingDepositMinor: null, reservationDepositMinor: 500_000 });
    const p = await publishListing(agentA);
    h.daraja.fail = true;
    const key = crypto.randomUUID();
    await expect(initiatePayment(h.ctx, customer, { purpose: 'RESERVATION_DEPOSIT', propertyId: p.id, phone: '254722000000', idempotencyKey: key })).rejects.toThrow();
    const [pay] = await h.store.query<Payment>(COLLECTIONS.payments, { where: [['idempotencyKey', '==', key]] });
    expect(pay!.status).toBe('FAILED');
  });
});

describe('Test C — CMS publishing', () => {
  const seo = { title: 'About Dwell East — test page', description: 'A description long enough to satisfy the SEO length rules for this test page.' };

  it('drafts, reviews, approves, publishes, revalidates and keeps history', async () => {
    const editor = await seedUser(h.ctx, 'editor', ['CONTENT_EDITOR']);
    const publisher = await seedUser(h.ctx, 'pub', ['CONTENT_PUBLISHER']);
    await expect(createDocument(h.ctx, customer, { type: 'PAGE', slug: 'about', title: 'About' })).rejects.toThrow(/permission/);
    const { document } = await createDocument(h.ctx, editor, { type: 'PAGE', slug: 'about', title: 'About Dwell East' });
    await saveDraft(h.ctx, editor, document.id, { title: 'About Dwell East', blocks: [{ type: 'richText', markdown: 'Version one' }], seo });
    await saveDraft(h.ctx, editor, document.id, { title: 'About Dwell East', blocks: [{ type: 'richText', markdown: 'Version two' }], seo });
    expect(await getPublished(h.ctx, 'PAGE', 'about')).toBeNull();

    await expect(runWorkflow(h.ctx, editor, document.id, { action: 'PUBLISH' })).rejects.toThrow(/permission/);
    await runWorkflow(h.ctx, editor, document.id, { action: 'SUBMIT_FOR_REVIEW' });
    await expect(saveDraft(h.ctx, editor, document.id, { title: 'x', blocks: [], seo })).rejects.toThrow(/in review/);
    await expect(runWorkflow(h.ctx, publisher, document.id, { action: 'PUBLISH' })).rejects.toThrow(/cannot move/);
    await runWorkflow(h.ctx, publisher, document.id, { action: 'REJECT', note: 'Tighten the intro' });
    await runWorkflow(h.ctx, editor, document.id, { action: 'SUBMIT_FOR_REVIEW' });
    await runWorkflow(h.ctx, publisher, document.id, { action: 'APPROVE' });
    await runWorkflow(h.ctx, publisher, document.id, { action: 'PUBLISH' });
    const live = await getPublished(h.ctx, 'PAGE', 'about');
    expect(live?.revision.blocks).toEqual([{ type: 'richText', markdown: 'Version two' }]);
    expect(live?.revision.seo.title).toBe(seo.title);
    expect(h.revalidated).toEqual(expect.arrayContaining(['cms:PAGE:about', 'sitemap']));

    await saveDraft(h.ctx, editor, document.id, { title: 'About Dwell East', blocks: [{ type: 'richText', markdown: 'Version three (draft)' }], seo });
    const revisions = await listRevisions(h.ctx, editor, document.id);
    expect(revisions.map((r) => r.number)).toEqual([4, 3, 2, 1]);
    await runWorkflow(h.ctx, editor, document.id, { action: 'RESTORE_REVISION', revisionId: revisions[1]!.id });
    expect((await listRevisions(h.ctx, editor, document.id))[0]!.blocks).toEqual([{ type: 'richText', markdown: 'Version two' }]);

    const audits = await h.store.query<AuditLog>(COLLECTIONS.auditLogs, { where: [['resource.id', '==', document.id]] });
    expect(audits.map((a) => a.actorUid)).toEqual(expect.arrayContaining(['editor', 'pub']));
  });

  it('publishes scheduled content when due and unpublishes', async () => {
    const editor = await seedUser(h.ctx, 'editor', ['CONTENT_EDITOR']);
    const publisher = await seedUser(h.ctx, 'pub', ['CONTENT_PUBLISHER']);
    const { document } = await createDocument(h.ctx, editor, { type: 'ARTICLE', slug: 'renting-in-kilimani', title: 'Renting guide' });
    await runWorkflow(h.ctx, editor, document.id, { action: 'SUBMIT_FOR_REVIEW' });
    await runWorkflow(h.ctx, publisher, document.id, { action: 'APPROVE' });
    await runWorkflow(h.ctx, publisher, document.id, { action: 'SCHEDULE', publishAt: '2027-03-01T08:00:00.000Z' });
    expect(await publishScheduled(h.ctx)).toBe(0);
    h.setNow('2027-03-01T08:01:00.000Z');
    expect(await publishScheduled(h.ctx)).toBe(1);
    expect(await getPublished(h.ctx, 'ARTICLE', 'renting-in-kilimani')).not.toBeNull();
    await runWorkflow(h.ctx, publisher, document.id, { action: 'UNPUBLISH' });
    expect(await getPublished(h.ctx, 'ARTICLE', 'renting-in-kilimani')).toBeNull();
  });

  it('prevents authors approving their own content', async () => {
    const pub = await seedUser(h.ctx, 'pub', ['CONTENT_PUBLISHER']);
    const { document } = await createDocument(h.ctx, pub, { type: 'PAGE', slug: 'faq', title: 'FAQ' });
    await runWorkflow(h.ctx, pub, document.id, { action: 'SUBMIT_FOR_REVIEW' });
    await expect(runWorkflow(h.ctx, pub, document.id, { action: 'APPROVE' })).rejects.toThrow(/Another reviewer/);
  });
});

describe('Test F — agency operations', () => {
  it('invites, onboards and isolates agencies', async () => {
    const invitee = await seedUser(h.ctx, 'newagent', ['CUSTOMER']);
    await expect(inviteMember(h.ctx, agentA, { email: 'newagent@test.invalid', role: 'AGENT' })).rejects.toThrow(/permission/);
    const { acceptUrl } = await inviteMember(h.ctx, agencyAdmin, { email: 'newagent@test.invalid', role: 'AGENT' });
    const token = acceptUrl.split('invite=')[1]!;
    const wrong = await seedUser(h.ctx, 'wrong', ['CUSTOMER']);
    await expect(acceptInvitation(h.ctx, wrong, token)).rejects.toThrow(/different email/);
    await expect(acceptInvitation(h.ctx, invitee, `${token}x`)).rejects.toThrow(/invalid/);
    const { agentId } = await acceptInvitation(h.ctx, invitee, token);
    await expect(acceptInvitation(h.ctx, invitee, token)).rejects.toThrow();

    const newAgent: Actor = { uid: 'newagent', roles: ['CUSTOMER', 'AGENT'], agencyId: 'agency1', agentId };
    const listing = await publishListing(newAgent);
    expect(listing.agencyId).toBe('agency1');
    const { leadId } = await submitEnquiry(h.ctx, null, { propertyId: listing.id, name: 'Lead For New', email: 'l@test.invalid', message: 'Interested in this unit', consentToContact: true, source: 'WEB_ENQUIRY' });
    await logActivity(h.ctx, newAgent, leadId, { type: 'WHATSAPP', summary: 'Sent photos', customerVisible: true });

    const members = await agencyMembers(h.ctx, agencyAdmin, 'agency1');
    expect(members.agents.map((a) => a.id)).toContain(agentId);
    await expect(agencyMembers(h.ctx, otherAgencyAdmin, 'agency1')).rejects.toThrow(/Not allowed/);
    expect((await listLeads(h.ctx, agencyAdmin, { scope: 'agency' })).total).toBe(1);
    expect((await listLeads(h.ctx, otherAgencyAdmin, { scope: 'agency' })).total).toBe(0);
    expect((await agentDashboard(h.ctx, agencyAdmin)).listingsByStatus.AVAILABLE).toBe(1);
  });
});

describe('Support desk', () => {
  it('takes public tickets, restricts the queue to support staff and audits updates', async () => {
    const { ticketId } = await createTicket(h.ctx, null, { email: 'someone@example.invalid', subject: 'Listing looks wrong', message: 'The photos do not match the description.', category: 'FRAUD_REPORT' });
    await expect(listTickets(h.ctx, customer)).rejects.toThrow(/permission/i);
    await expect(updateTicket(h.ctx, customer, ticketId, { status: 'RESOLVED' })).rejects.toThrow(/permission/i);
    expect((await listTickets(h.ctx, admin, 'OPEN')).map((t) => t.id)).toContain(ticketId);
    const t = await updateTicket(h.ctx, admin, ticketId, { assignToMe: true, status: 'IN_PROGRESS', note: 'Contacted listing agent' });
    expect(t.assigneeUid).toBe(admin.uid);
    expect(t.notes).toHaveLength(1);
    await updateTicket(h.ctx, admin, ticketId, { status: 'CLOSED' });
    await expect(updateTicket(h.ctx, admin, ticketId, { status: 'RESOLVED' })).rejects.toThrow(/Re-open/);
    const audits = await h.store.query<AuditLog>(COLLECTIONS.auditLogs, { where: [['resource.id', '==', ticketId]] });
    expect(audits).toHaveLength(2);
  });
});
