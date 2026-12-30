import { beforeEach, describe, expect, it } from 'vitest';
import type { Actor, AuditLog, Lead, MarketingDelivery, MarketingEmail, Notification, Payment, Property, SavedSearch, SourcingOpportunity, SupportTicket, UserProfile, Viewing } from '@dwell-east/domain';
import { attributionSchema, campaignInputSchema, manualLeadSchema, opportunityInputSchema, ownerEnquirySchema, postInputSchema, propertySearchSchema } from '@dwell-east/validation';
import { makeHarness, seedAgency, seedAgent, seedUser, validListing } from './harness';
import { COLLECTIONS } from '../store/types';
import { changePropertyStatus, createProperty, moderateProperty } from '../services/properties';
import { assignLead, changeLeadStage, createManualLead, logActivity, submitEnquiry } from '../services/crm';
import { actOnViewing, requestViewing } from '../services/viewings';
import { actOnOpportunity, addSourcingDocument, createOpportunity, getOpportunity, listOpportunities, notifyDueFollowUps, readSourcingDocument, submitOwnerEnquiry } from '../services/sourcing';
import { actOnCampaign, actOnMarketingEmail, actOnPost, createCampaign, getCampaign, marketingReport, notifyDuePosts, recordSpend, saveMarketingEmail, savePost, sendMarketingEmails, unsubscribe } from '../services/marketing';
import { actOnCommission, agentPerformance, createCommission, listCommissions } from '../services/performance';
import { addTimeOff, availableSlots } from '../services/availability';
import { createSavedSearch, sendSearchAlerts, updateSavedSearch } from '../services/saved-searches';
import { createTicket, myTickets, replyToTicket } from '../services/support';
import { eraseAccount, listErasureRequests } from '../services/account-erasure';
import { automationOverview, updateRule } from '../services/automation-admin';
import { requestAccountDeletion, addFavourite } from '../services/users';

let h: ReturnType<typeof makeHarness>;
let admin: Actor, agentA: Actor, agentB: Actor, agencyAdmin: Actor, otherAgent: Actor, customer: Actor, officer: Actor, officer2: Actor, sManager: Actor, marketer: Actor, mManager: Actor;

class FakeEmail {
  sent: { to: string; subject: string; text: string; headers?: Record<string, string>; idempotencyKey: string }[] = [];
  failFor = new Set<string>();
  async send(i: { to: string; subject: string; text: string; headers?: Record<string, string>; idempotencyKey: string }) {
    if (this.failFor.has(i.to)) throw new Error('rejected');
    this.sent.push(i);
    return { messageId: `m_${this.sent.length}` };
  }
}

async function publishListing(agent: Actor, overrides: Partial<typeof validListing> = {}): Promise<Property> {
  const p = await createProperty(h.ctx, agent, { ...validListing, ...overrides });
  await changePropertyStatus(h.ctx, agent, p.id, 'PENDING_REVIEW');
  return moderateProperty(h.ctx, admin, p.id, { decision: 'APPROVE', verification: 'UNCHANGED' });
}
const inbox = async (uid: string) => (await h.store.query<Notification>(COLLECTIONS.notifications, { where: [['recipientUid', '==', uid], ['channel', '==', 'IN_APP']] })).map((n) => n.template);

beforeEach(async () => {
  h = makeHarness();
  admin = await seedUser(h.ctx, 'admin', ['PLATFORM_ADMIN']);
  await seedAgency(h.ctx, 'agency1');
  await seedAgency(h.ctx, 'agency2');
  agentA = await seedAgent(h.ctx, 'ua', 'agentA', 'agency1');
  agentB = await seedAgent(h.ctx, 'ub', 'agentB', 'agency1');
  agencyAdmin = await seedAgent(h.ctx, 'uadm', 'agentAdm', 'agency1', ['CUSTOMER', 'AGENT', 'AGENCY_ADMIN']);
  otherAgent = await seedAgent(h.ctx, 'ux', 'agentX', 'agency2');
  customer = await seedUser(h.ctx, 'cust', ['CUSTOMER'], { phone: '254722000000' });
  officer = await seedUser(h.ctx, 'off1', ['CUSTOMER', 'SOURCING_OFFICER']);
  officer2 = await seedUser(h.ctx, 'off2', ['CUSTOMER', 'SOURCING_OFFICER']);
  sManager = await seedUser(h.ctx, 'smgr', ['CUSTOMER', 'SOURCING_MANAGER']);
  marketer = await seedUser(h.ctx, 'mkt', ['CUSTOMER', 'MARKETING_SPECIALIST']);
  mManager = await seedUser(h.ctx, 'mmgr', ['CUSTOMER', 'MARKETING_MANAGER']);
});

// ---------------- Sourcing ----------------
const ownerForm = (over: object = {}) => ownerEnquirySchema.parse({ listingType: 'RENT', propertyType: 'APARTMENT', locationId: 'loc_kilimani', estate: 'Test Court', unit: 'B4', bedrooms: 2, bathrooms: 2, askingPrice: 90000, name: 'Test Owner', phone: '0733000111', role: 'OWNER', consentToContact: true, ...over });
const EVIDENCE = 'Test evidence: seen in person by the officer.';

async function readyForApproval(over: object = {}) {
  const o = await createOpportunity(h.ctx, officer, opportunityInputSchema.parse({ listingType: 'RENT', propertyType: 'APARTMENT', locationId: 'loc_kilimani', estate: 'Test Court', unit: 'B4', bedrooms: 2, bathrooms: 2, askingPrice: 90000, channel: 'DIRECT_OWNER', contact: { name: 'Test Owner', phone: '0733000111', role: 'OWNER', consentToContact: true }, ...over }));
  await actOnOpportunity(h.ctx, officer, o.id, { action: 'LOG', type: 'CALL', summary: 'Called the owner' });
  await actOnOpportunity(h.ctx, officer, o.id, { action: 'MOVE', to: 'VERIFICATION' });
  for (const check of ['CONTACT_IDENTITY', 'OWNERSHIP_EVIDENCE', 'MANDATE', 'LOCATION_VISIT'] as const) await actOnOpportunity(h.ctx, officer, o.id, { action: 'CHECK', check, status: 'PASSED', note: EVIDENCE });
  await actOnOpportunity(h.ctx, officer, o.id, { action: 'MOVE', to: 'NEGOTIATION' });
  return o.id;
}

describe('Property sourcing', () => {
  it('takes an owner enquiry through verification and approval to a listing draft', async () => {
    const { reference } = await submitOwnerEnquiry(h.ctx, null, ownerForm());
    expect(await inbox('smgr')).toContain('sourcing_received');
    expect(await h.store.count(COLLECTIONS.properties)).toBe(0); // an enquiry never creates a listing
    await expect(getOpportunity(h.ctx, officer, reference)).rejects.toThrow(/not found/i);
    await expect(actOnOpportunity(h.ctx, sManager, reference, { action: 'ASSIGN', uid: 'cust' })).rejects.toThrow(/sourcing team/);
    await actOnOpportunity(h.ctx, sManager, reference, { action: 'ASSIGN', uid: 'off1' });
    expect(await inbox('off1')).toContain('sourcing_assigned');
    await expect(actOnOpportunity(h.ctx, officer, reference, { action: 'MOVE', to: 'NEGOTIATION' })).rejects.toThrow(/cannot move/);
    await actOnOpportunity(h.ctx, officer, reference, { action: 'LOG', type: 'CALL', summary: 'Spoke to the owner' });
    expect((await getOpportunity(h.ctx, officer, reference)).opportunity.stage).toBe('CONTACTED');
    await actOnOpportunity(h.ctx, officer, reference, { action: 'MOVE', to: 'VERIFICATION' });
    for (const check of ['CONTACT_IDENTITY', 'OWNERSHIP_EVIDENCE', 'MANDATE', 'LOCATION_VISIT'] as const) await actOnOpportunity(h.ctx, officer, reference, { action: 'CHECK', check, status: 'PASSED', note: EVIDENCE });
    await actOnOpportunity(h.ctx, officer, reference, { action: 'MOVE', to: 'NEGOTIATION' });
    await expect(actOnOpportunity(h.ctx, officer, reference, { action: 'MOVE', to: 'PENDING_APPROVAL' })).rejects.toThrow(/Commission terms/);
    await actOnOpportunity(h.ctx, officer, reference, { action: 'SET_TERMS', commissionPercent: 7.5, referralFee: 0 });
    await actOnOpportunity(h.ctx, officer, reference, { action: 'MOVE', to: 'PENDING_APPROVAL' });
    expect(await inbox('smgr')).toContain('sourcing_submitted');
    await expect(actOnOpportunity(h.ctx, officer, reference, { action: 'MOVE', to: 'APPROVED' })).rejects.toThrow(/permission/);
    await expect(actOnOpportunity(h.ctx, sManager, reference, { action: 'SET_PRICE', askingPrice: 1 })).rejects.toThrow(/Return this/);
    await actOnOpportunity(h.ctx, sManager, reference, { action: 'MOVE', to: 'APPROVED' });
    expect(await inbox('off1')).toContain('sourcing_decided');

    const convert = { action: 'CONVERT' as const, agentId: 'agentA', title: 'Two bedroom apartment, Test Court', description: 'Test description. '.repeat(6), furnishing: 'UNFURNISHED' as const, sizeSqm: null, amenities: [] };
    await expect(actOnOpportunity(h.ctx, officer, reference, convert)).rejects.toThrow(/permission/);
    const done = await actOnOpportunity(h.ctx, sManager, reference, convert);
    expect(done).toMatchObject({ stage: 'CONVERTED', convertedBy: 'smgr', decidedBy: 'smgr', submittedBy: 'off1', sourcedBy: 'website', verifiedBy: ['off1'] });
    const p = (await h.store.get<Property>(COLLECTIONS.properties, done.propertyId!))!;
    expect(p).toMatchObject({ status: 'DRAFT', agentId: 'agentA', priceMinor: 9_000_000, verification: 'UNVERIFIED', sourcingOpportunityId: reference });
    await expect(changePropertyStatus(h.ctx, agentA, p.id, 'PENDING_REVIEW')).rejects.toThrow(/photo|image/i); // moderation rules still apply
    await expect(actOnOpportunity(h.ctx, sManager, reference, convert)).rejects.toThrow(/already a listing|cannot move/);
    expect(await h.store.count(COLLECTIONS.properties)).toBe(1);
  });

  it('does not let anyone approve a property they sourced or verified', async () => {
    const id = await readyForApproval();
    await actOnOpportunity(h.ctx, sManager, id, { action: 'SET_TERMS', commissionFixed: 50000 });
    await actOnOpportunity(h.ctx, sManager, id, { action: 'MOVE', to: 'VERIFICATION' });
    await actOnOpportunity(h.ctx, sManager, id, { action: 'CHECK', check: 'MANDATE', status: 'PASSED', note: EVIDENCE });
    await actOnOpportunity(h.ctx, sManager, id, { action: 'MOVE', to: 'NEGOTIATION' });
    await actOnOpportunity(h.ctx, officer, id, { action: 'MOVE', to: 'PENDING_APPROVAL' });
    await expect(actOnOpportunity(h.ctx, sManager, id, { action: 'MOVE', to: 'APPROVED' })).rejects.toThrow(/did not source/);
    await expect(actOnOpportunity(h.ctx, admin, id, { action: 'MOVE', to: 'REJECTED' })).rejects.toThrow(/Explain/);
    expect((await actOnOpportunity(h.ctx, admin, id, { action: 'MOVE', to: 'APPROVED' })).decidedBy).toBe('admin');
  });

  it('flags duplicates by contact, home and existing listing, and requires them to be reviewed', async () => {
    const live = await publishListing(agentA, { estate: 'Test Court Apartments' });
    const first = await submitOwnerEnquiry(h.ctx, null, ownerForm());
    const id = await readyForApproval({ unit: null });
    const o = (await h.store.get<SourcingOpportunity>(COLLECTIONS.sourcingOpportunities, id))!;
    expect(o.possibleDuplicates.map((d) => d.id).sort()).toEqual([first.reference, live.id].sort());
    await actOnOpportunity(h.ctx, officer, id, { action: 'SET_TERMS', commissionPercent: 5 });
    await expect(actOnOpportunity(h.ctx, officer, id, { action: 'MOVE', to: 'PENDING_APPROVAL' })).rejects.toThrow(/duplicates/i);
    await actOnOpportunity(h.ctx, officer, id, { action: 'RESOLVE_DUPLICATES', note: 'Different unit in the same court' });
    await actOnOpportunity(h.ctx, officer, id, { action: 'MOVE', to: 'PENDING_APPROVAL' });
  });

  it('isolates officers from each other and customers from the pipeline', async () => {
    const id = await readyForApproval();
    await expect(getOpportunity(h.ctx, officer2, id)).rejects.toThrow(/not found/i);
    await expect(actOnOpportunity(h.ctx, officer2, id, { action: 'LOG', type: 'NOTE', summary: 'Should fail' })).rejects.toThrow(/not found/i);
    await expect(listOpportunities(h.ctx, officer2, { scope: 'all' })).rejects.toThrow(/permission/);
    expect(await listOpportunities(h.ctx, officer2, {})).toEqual([]);
    for (const a of [customer, agentA, agencyAdmin, mManager]) await expect(listOpportunities(h.ctx, a, {})).rejects.toThrow(/permission/);
  });

  it('stores documents privately, checks their real type and audits each read', async () => {
    const id = await readyForApproval();
    const pdf = new TextEncoder().encode('%PDF-1.4 test');
    await expect(addSourcingDocument(h.ctx, officer, id, { bytes: new TextEncoder().encode('<script>'), kind: 'OWNERSHIP', name: 'a.pdf' })).rejects.toThrow(/PDF, JPEG/);
    const doc = await addSourcingDocument(h.ctx, officer, id, { bytes: pdf, kind: 'OWNERSHIP', name: '../../title deed.pdf' });
    expect(doc.name).not.toContain('/');
    expect((h.ctx.blobs as unknown as { blobs: Map<string, unknown> }).blobs.size).toBe(0); // not in the publicly served store
    expect((await readSourcingDocument(h.ctx, sManager, id, doc.id)).bytes).toEqual(pdf);
    await expect(readSourcingDocument(h.ctx, officer2, id, doc.id)).rejects.toThrow(/not found/i);
    expect((await h.store.query<AuditLog>(COLLECTIONS.auditLogs, { where: [['action', '==', 'sourcing.document_viewed']] })).length).toBe(1);
  });

  it('reminds the officer once when a follow-up is due', async () => {
    const id = await readyForApproval();
    await expect(actOnOpportunity(h.ctx, officer, id, { action: 'FOLLOW_UP', at: '2027-02-01T09:00:00Z' })).rejects.toThrow(/future/);
    await actOnOpportunity(h.ctx, officer, id, { action: 'FOLLOW_UP', at: '2027-03-01T08:00:00Z', note: 'Collect the mandate' });
    expect(await notifyDueFollowUps(h.ctx)).toBe(0);
    h.advance(3 * 3600_000);
    expect(await notifyDueFollowUps(h.ctx)).toBe(1);
    expect(await notifyDueFollowUps(h.ctx)).toBe(0);
    expect(await inbox('off1')).toContain('sourcing_follow_up_due');
  });

  it('starts verification again when a rejected opportunity is reopened', async () => {
    const id = await readyForApproval();
    await actOnOpportunity(h.ctx, officer, id, { action: 'SET_TERMS', commissionPercent: 5 });
    await actOnOpportunity(h.ctx, officer, id, { action: 'MOVE', to: 'PENDING_APPROVAL' });
    await actOnOpportunity(h.ctx, sManager, id, { action: 'MOVE', to: 'REJECTED', note: 'Mandate expired' });
    const o = await actOnOpportunity(h.ctx, officer, id, { action: 'MOVE', to: 'CONTACTED' });
    expect(o.checks.MANDATE.status).toBe('PENDING');
    expect(o.verifiedBy).toEqual([]);
  });
});

// ---------------- Marketing ----------------
const campaignInput = (over: object = {}) => campaignInputSchema.parse({ name: 'Test Kilimani rentals', code: 'test-kilimani', objective: 'LEAD_GENERATION', channels: ['FACEBOOK', 'EMAIL'], audience: 'Test audience', budget: 50000, startsOn: '2027-03-01', endsOn: '2027-03-31', landingPath: '/properties/for-rent', ...over });
async function activeCampaign() {
  const c = await createCampaign(h.ctx, marketer, campaignInput());
  await actOnCampaign(h.ctx, marketer, c.id, { action: 'SUBMIT' });
  await actOnCampaign(h.ctx, mManager, c.id, { action: 'APPROVE' });
  return actOnCampaign(h.ctx, marketer, c.id, { action: 'ACTIVATE' });
}
const fromCampaign = attributionSchema.parse({ utmSource: 'facebook', utmMedium: 'paid-social', utmCampaign: 'test-kilimani' });

describe('Marketing', () => {
  it('runs a campaign through review and attributes real enquiries, cost and revenue to it', async () => {
    const p = await publishListing(agentA);
    const draft = await createCampaign(h.ctx, marketer, campaignInput());
    await expect(createCampaign(h.ctx, marketer, campaignInput())).rejects.toThrow(/already used/);
    await expect(createCampaign(h.ctx, agentA, campaignInput({ code: 'other-code' }))).rejects.toThrow(/permission/);
    await submitEnquiry(h.ctx, null, { propertyId: p.id, name: 'Early Test', phone: '254733000009', message: 'Before the campaign ran', consentToContact: true, source: 'WEB_ENQUIRY', attribution: fromCampaign });
    await actOnCampaign(h.ctx, marketer, draft.id, { action: 'SUBMIT' });
    expect(await inbox('mmgr')).toContain('marketing_review_requested');
    await expect(actOnCampaign(h.ctx, marketer, draft.id, { action: 'APPROVE' })).rejects.toThrow(/permission/);
    await expect(recordSpend(h.ctx, marketer, draft.id, { channel: 'FACEBOOK', amount: 10, spentOn: '2027-03-01', reference: 'inv' })).rejects.toThrow(/approved/);
    await actOnCampaign(h.ctx, mManager, draft.id, { action: 'APPROVE' });
    await actOnCampaign(h.ctx, marketer, draft.id, { action: 'ACTIVATE' });

    const before = await getCampaign(h.ctx, marketer, draft.id);
    expect(before.results).toMatchObject({ leads: 0, spendMinor: 0, costPerLeadMinor: null, returnOnSpend: null }); // unknown, not zero

    const ids: string[] = [];
    for (const n of [1, 2]) ids.push((await submitEnquiry(h.ctx, null, { propertyId: p.id, name: `Test Lead ${n}`, phone: `25473300010${n}`, message: 'Interested, is it available?', consentToContact: true, source: 'WEB_ENQUIRY', attribution: fromCampaign })).leadId);
    expect(await h.store.get<Lead>(COLLECTIONS.leads, ids[0]!)).toMatchObject({ campaignId: draft.id, campaign: 'test-kilimani' });
    await recordSpend(h.ctx, marketer, draft.id, { channel: 'FACEBOOK', amount: 10000, spentOn: '2027-03-01', reference: 'Test invoice 1' });
    await expect(recordSpend(h.ctx, marketer, draft.id, { channel: 'FACEBOOK', amount: -20000, spentOn: '2027-03-01', reference: 'Bad correction' })).rejects.toThrow(/below zero/);

    for (const to of ['CONTACTED', 'QUALIFIED', 'NEGOTIATION', 'CONVERTED'] as const) await changeLeadStage(h.ctx, agentA, ids[0]!, to);
    const com = await createCommission(h.ctx, agencyAdmin, { leadId: ids[0]!, dealValue: 85000, ratePercent: 50, referralFee: 0 });
    expect((await getCampaign(h.ctx, mManager, draft.id)).results.revenueMinor).toBe(0); // pending commission is not revenue
    await actOnCommission(h.ctx, admin, com.id, { action: 'APPROVE' });
    const { results } = await getCampaign(h.ctx, mManager, draft.id);
    expect(results).toMatchObject({ leads: 2, qualified: 1, converted: 1, spendMinor: 1_000_000, costPerLeadMinor: 500_000, costPerCustomerMinor: 1_000_000, revenueMinor: 4_250_000, returnOnSpend: 4.25 });

    const report = await marketingReport(h.ctx, mManager, { from: '2027-03-01', to: '2027-03-31' });
    expect(report.totals.leads).toBe(3);
    expect(report.byAcquisition).toEqual([{ key: 'PAID', leads: 3, qualified: 1, converted: 1, viewings: 0, hoursToContact: 0 }]);
    expect(report.campaigns[0]).toMatchObject({ leads: 2 }); // the enquiry before launch is not credited
    await expect(marketingReport(h.ctx, agencyAdmin, { from: '2027-03-01', to: '2027-03-31' })).rejects.toThrow(/permission/);
  });

  it('keeps first-touch attribution when the same customer returns another way', async () => {
    const c = await activeCampaign();
    const p = await publishListing(agentA);
    const enquire = (attribution?: typeof fromCampaign) => submitEnquiry(h.ctx, null, { propertyId: p.id, name: 'Test Return', phone: '254733000200', message: 'Interested in this home', consentToContact: true, source: 'WEB_ENQUIRY', attribution });
    const a = await enquire(fromCampaign);
    const b = await enquire();
    expect(b.leadId).toBe(a.leadId);
    expect((await h.store.get<Lead>(COLLECTIONS.leads, a.leadId))?.campaignId).toBe(c.id);
  });

  it('marks a post published only with the live link, after another person approves it', async () => {
    const c = await activeCampaign();
    const post = await savePost(h.ctx, mManager, postInputSchema.parse({ campaignId: c.id, platform: 'INSTAGRAM', title: 'Test post', text: 'Test caption', scheduledFor: '2027-03-01T08:00:00Z', assigneeUid: 'mkt' }));
    await expect(savePost(h.ctx, marketer, postInputSchema.parse({ platform: 'X', title: 'Test post', text: 'Hi', scheduledFor: '2027-03-01T08:00:00Z', assigneeUid: 'cust' }))).rejects.toThrow(/marketing team/);
    expect(postInputSchema.safeParse({ platform: 'X', title: 'Test', text: 'x'.repeat(281), scheduledFor: '2027-03-01T08:00:00Z' }).success).toBe(false);
    await actOnPost(h.ctx, mManager, post.id, { action: 'SUBMIT' });
    await expect(actOnPost(h.ctx, mManager, post.id, { action: 'APPROVE' })).rejects.toThrow(/Another manager/);
    await expect(actOnPost(h.ctx, marketer, post.id, { action: 'RETRY' })).rejects.toThrow(/failed post/);
    await actOnPost(h.ctx, admin, post.id, { action: 'APPROVE' });
    expect(await notifyDuePosts(h.ctx)).toBe(0);
    h.advance(3 * 3600_000);
    expect(await notifyDuePosts(h.ctx)).toBe(1);
    expect(await notifyDuePosts(h.ctx)).toBe(0);
    expect(await inbox('mkt')).toContain('marketing_post_due');
    for (const url of ['https://example.com/p/1', 'http://instagram.com/p/1', 'https://instagram.com.evil.test/p/1']) await expect(actOnPost(h.ctx, marketer, post.id, { action: 'MARK_PUBLISHED', url })).rejects.toThrow(/live link/);
    expect(await actOnPost(h.ctx, marketer, post.id, { action: 'MARK_PUBLISHED', url: 'https://www.instagram.com/p/test1' })).toMatchObject({ status: 'PUBLISHED' });
  });

  it('emails only opted-in active customers, once each, with a working unsubscribe', async () => {
    const c = await activeCampaign();
    await seedUser(h.ctx, 'in1', ['CUSTOMER'], prefs(true));
    await seedUser(h.ctx, 'in2', ['CUSTOMER'], prefs(true));
    await seedUser(h.ctx, 'gone', ['CUSTOMER'], { ...prefs(true), status: 'SUSPENDED' });
    const e = await saveMarketingEmail(h.ctx, marketer, { campaignId: c.id, subject: 'Test homes in Kilimani', body: 'Test body for the marketing email.', segment: { kind: 'ALL_OPTED_IN', listingType: null, locationSlug: null } });
    await actOnMarketingEmail(h.ctx, marketer, e.id, { action: 'SUBMIT' });
    await actOnMarketingEmail(h.ctx, mManager, e.id, { action: 'APPROVE' });
    await expect(actOnMarketingEmail(h.ctx, mManager, e.id, { action: 'SEND' })).rejects.toThrow(/No email provider/);
    const mail = new FakeEmail();
    mail.failFor.add('in2@test.invalid');
    h.ctx.integrations.email = mail;
    await expect(actOnMarketingEmail(h.ctx, marketer, e.id, { action: 'SEND' })).rejects.toThrow(/permission/);
    await actOnMarketingEmail(h.ctx, mManager, e.id, { action: 'SEND' });
    await sendMarketingEmails(h.ctx);
    await sendMarketingEmails(h.ctx);
    const marketing = mail.sent.filter((m) => m.subject === e.subject);
    expect(marketing.map((m) => m.to)).toEqual(['in1@test.invalid']);
    expect(marketing[0]!.text).toContain('utm_campaign=test-kilimani');
    expect(marketing[0]!.headers?.['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
    expect(await h.store.get<MarketingEmail>(COLLECTIONS.marketingEmails, e.id)).toMatchObject({ status: 'SENT', submitted: 1, failed: 1 });

    const d = (await h.store.get<MarketingDelivery>(COLLECTIONS.marketingDeliveries, `${e.id}_in1`))!;
    await expect(unsubscribe(h.ctx, 'x'.repeat(32))).rejects.toThrow(/not valid/);
    await unsubscribe(h.ctx, d.unsubscribeToken);
    await unsubscribe(h.ctx, d.unsubscribeToken);
    expect((await h.store.get<UserProfile>(COLLECTIONS.users, 'in1'))?.notificationPreferences.marketing).toBe(false);
    expect((await h.store.get<MarketingEmail>(COLLECTIONS.marketingEmails, e.id))?.unsubscribed).toBe(1);
  });

  it('holds an email while its campaign is paused', async () => {
    const c = await activeCampaign();
    await seedUser(h.ctx, 'in1', ['CUSTOMER'], prefs(true));
    const mail = new FakeEmail();
    h.ctx.integrations.email = mail;
    const e = await saveMarketingEmail(h.ctx, marketer, { campaignId: c.id, subject: 'Test paused email', body: 'Test body for the marketing email.', segment: { kind: 'ALL_OPTED_IN', listingType: null, locationSlug: null } });
    for (const action of ['SUBMIT', 'APPROVE', 'SEND'] as const) await actOnMarketingEmail(h.ctx, action === 'SUBMIT' ? marketer : mManager, e.id, { action });
    await actOnCampaign(h.ctx, marketer, c.id, { action: 'PAUSE' });
    expect(await sendMarketingEmails(h.ctx)).toBe(0);
    await actOnCampaign(h.ctx, marketer, c.id, { action: 'ACTIVATE' });
    expect(await sendMarketingEmails(h.ctx)).toBe(1);
  });
});
const prefs = (marketing: boolean) => ({ notificationPreferences: { IN_APP: true, EMAIL: true, WHATSAPP: false, PUSH: false, marketing } });

// ---------------- CRM additions ----------------
describe('CRM: manual leads, commission and performance', () => {
  const manual = (over: object = {}) => manualLeadSchema.parse({ name: 'Test Walk-in', phone: '0733000300', source: 'WALK_IN', consentToContact: true, ...over });

  it('adds a lead for the agent, and refuses duplicates and other agencies’ listings', async () => {
    expect(manualLeadSchema.safeParse({ name: 'No Consent', phone: '0733000300', source: 'PHONE' }).success).toBe(false);
    const p = await publishListing(agentA);
    const l = await createManualLead(h.ctx, agentB, manual({ propertyId: p.id }));
    expect(l).toMatchObject({ stage: 'ASSIGNED', assignedAgentId: 'agentB', agencyId: 'agency1', source: 'WALK_IN', reachedStages: ['NEW', 'ASSIGNED'] });
    await expect(createManualLead(h.ctx, agentA, manual())).rejects.toThrow(/colleague already has/);
    await expect(createManualLead(h.ctx, otherAgent, manual({ propertyId: p.id }))).rejects.toThrow(/your agency/);
    await expect(createManualLead(h.ctx, customer, manual())).rejects.toThrow(/permission/);
    expect((await createManualLead(h.ctx, otherAgent, manual())).agencyId).toBe('agency2'); // agencies do not see each other's contacts
  });

  it('records commission with separation of duties and agency isolation', async () => {
    const p = await publishListing(agentA);
    const l = await createManualLead(h.ctx, agentA, manual({ propertyId: p.id }));
    const input = { leadId: l.id, dealValue: 85000, ratePercent: 50, referralFee: 0 };
    await expect(createCommission(h.ctx, agencyAdmin, input)).rejects.toThrow(/converted/);
    for (const to of ['CONTACTED', 'QUALIFIED', 'NEGOTIATION', 'CONVERTED'] as const) await changeLeadStage(h.ctx, agentA, l.id, to);
    await expect(createCommission(h.ctx, agentA, input)).rejects.toThrow(/manager/);
    const c = await createCommission(h.ctx, agencyAdmin, input);
    expect(c.amountMinor).toBe(4_250_000);
    await expect(createCommission(h.ctx, agencyAdmin, input)).rejects.toThrow(/already recorded/);
    await expect(actOnCommission(h.ctx, agencyAdmin, c.id, { action: 'APPROVE' })).rejects.toThrow(/other than/);
    await expect(actOnCommission(h.ctx, admin, c.id, { action: 'MARK_PAID', paymentReference: 'TEST-REF' })).rejects.toThrow(/cannot move/);
    await actOnCommission(h.ctx, admin, c.id, { action: 'APPROVE' });
    await actOnCommission(h.ctx, agencyAdmin, c.id, { action: 'MARK_PAID', paymentReference: 'TEST-REF' });
    expect((await listCommissions(h.ctx, agentA)).length).toBe(1);
    expect((await listCommissions(h.ctx, agentB)).length).toBe(0);
    expect((await listCommissions(h.ctx, otherAgent)).length).toBe(0);
    await expect(listCommissions(h.ctx, customer)).rejects.toThrow(/Not allowed/);
  });

  it('reports response time and conversion, with nulls where there is no data', async () => {
    const p = await publishListing(agentA);
    const l = await createManualLead(h.ctx, agentA, manual({ propertyId: p.id }));
    h.advance(30 * 60_000);
    await logActivity(h.ctx, agentA, l.id, { type: 'CALL', summary: 'First call', customerVisible: false });
    await createManualLead(h.ctx, agentB, manual({ phone: '0733000301' }));
    const period = { from: '2027-03-01', to: '2027-03-31' };
    const r = await agentPerformance(h.ctx, agencyAdmin, period);
    expect(r.rows.find((x) => x.agentId === 'agentA')).toMatchObject({ leads: 1, contacted: 1, medianFirstResponseMinutes: 30, conversionRate: null });
    expect(r.rows.find((x) => x.agentId === 'agentB')).toMatchObject({ contacted: 0, medianFirstResponseMinutes: null });
    expect((await agentPerformance(h.ctx, agentA, period)).rows.map((x) => x.agentId)).toEqual(['agentA']);
  });

  it('keeps stage history when a lost lead is reassigned', async () => {
    const l = await createManualLead(h.ctx, agentA, manual());
    await changeLeadStage(h.ctx, agentA, l.id, 'CONTACTED');
    await changeLeadStage(h.ctx, agentA, l.id, 'LOST', { lostReason: 'OTHER' });
    const again = await assignLead(h.ctx, agencyAdmin, l.id, 'agentB', 'Second chance');
    expect(again.reachedStages).toEqual(expect.arrayContaining(['NEW', 'ASSIGNED', 'CONTACTED', 'LOST']));
  });
});

describe('Availability', () => {
  it('offers only free times, and blocks time off without cancelling bookings', async () => {
    const p = await publishListing(agentA);
    const all = await availableSlots(h.ctx, p.id, '2027-03-03');
    const nine = '2027-03-03T06:00:00.000Z';
    expect(all).toContain(nine);
    await requestViewing(h.ctx, customer, { propertyId: p.id, startsAt: nine, name: 'Test Customer', phone: '254722000000' });
    const after = await availableSlots(h.ctx, p.id, '2027-03-03');
    expect(after).not.toContain(nine);
    expect(after).not.toContain('2027-03-03T06:30:00.000Z'); // overlaps the 45-minute viewing
    const off = await addTimeOff(h.ctx, agentA, { startsAt: '2027-03-03T05:00:00Z', endsAt: '2027-03-03T10:00:00Z' });
    expect(off.affectedViewings).toBe(1);
    expect((await availableSlots(h.ctx, p.id, '2027-03-03')).every((s) => s >= '2027-03-03T10:00:00.000Z')).toBe(true);
    const leads = await h.store.count(COLLECTIONS.leads);
    await expect(requestViewing(h.ctx, null, { propertyId: p.id, startsAt: '2027-03-03T08:00:00Z', name: 'Test Two', phone: '254722000001' })).rejects.toThrow(/not available then/);
    expect(await h.store.count(COLLECTIONS.leads)).toBe(leads);
  });

  it('can move a viewing to a time that overlaps its own slot', async () => {
    const p = await publishListing(agentA);
    const { viewing } = await requestViewing(h.ctx, customer, { propertyId: p.id, startsAt: '2027-03-03T06:00:00Z', name: 'Test Customer', phone: '254722000000' });
    const r = await actOnViewing(h.ctx, agentA, viewing.id, { action: 'PROPOSE_RESCHEDULE', startsAt: '2027-03-03T06:30:00Z' });
    expect(r.viewing.startsAt).toBe('2027-03-03T06:30:00.000Z');
  });
});

describe('Saved searches', () => {
  const save = (q: object, name = 'Test search') => createSavedSearch(h.ctx, customer, { name, query: propertySearchSchema.parse(q), alertsEnabled: true });

  it('alerts once a day, only about homes published since the last check', async () => {
    await publishListing(agentA); // published before the search was saved
    h.advance(60_000);
    const s = await save({ location: 'kilimani', listingType: 'RENT' });
    await expect(save({ listingType: 'RENT', location: 'kilimani', page: '3' })).rejects.toThrow(/already saved/);
    await expect(save({})).rejects.toThrow(/at least one filter/);
    h.advance(25 * 3600_000);
    expect(await sendSearchAlerts(h.ctx)).toBe(0);
    h.advance(3600_000);
    await publishListing(agentA, { title: 'Another test apartment in Kilimani' });
    await publishListing(agentA, { title: 'A test apartment in Karen', locationId: 'loc_karen' });
    expect(await sendSearchAlerts(h.ctx)).toBe(0); // already checked today
    h.advance(24 * 3600_000);
    expect(await sendSearchAlerts(h.ctx)).toBe(1);
    expect(await sendSearchAlerts(h.ctx)).toBe(0);
    const [n] = await h.store.query<Notification>(COLLECTIONS.notifications, { where: [['recipientUid', '==', 'cust'], ['template', '==', 'search_alert'], ['channel', '==', 'IN_APP']] });
    expect(n!.body).toMatch(/^1 new home matches/);
    await expect(updateSavedSearch(h.ctx, agentA, s.id, { alertsEnabled: false })).rejects.toThrow(/not found/i);
    await updateSavedSearch(h.ctx, customer, s.id, { alertsEnabled: false });
    expect((await h.store.get<SavedSearch>(COLLECTIONS.savedSearches, s.id))?.alertsEnabled).toBe(false);
  });
});

describe('Support conversation', () => {
  it('lets staff and the customer reply, hides internal notes, and records what happened to the email', async () => {
    const { ticketId } = await createTicket(h.ctx, customer, { email: 'cust@test.invalid', subject: 'Test question', message: 'Test support message', category: 'OTHER' });
    await h.store.update(COLLECTIONS.supportTickets, ticketId, { notes: [{ body: 'internal' }] });
    const t = (await replyToTicket(h.ctx, admin, ticketId, 'Test answer')) as SupportTicket;
    expect(t.replies![0]!.emailStatus).toBe('SKIPPED');
    expect(await inbox('cust')).toContain('support_replied');
    await replyToTicket(h.ctx, customer, ticketId, 'Thank you');
    const [mine] = await myTickets(h.ctx, customer);
    expect(mine!.replies.map((r) => r.from)).toEqual(['STAFF', 'CUSTOMER']);
    expect(JSON.stringify(mine)).not.toMatch(/internal|authorUid|emailStatus|assigneeUid/);
    await expect(replyToTicket(h.ctx, agentA, ticketId, 'Not mine')).rejects.toThrow(/not found/i);
  });
});

describe('Account erasure', () => {
  it('waits for open commitments, then removes personal data and keeps payment records', async () => {
    const p = await publishListing(agentA);
    await submitEnquiry(h.ctx, null, { propertyId: p.id, name: 'Before Account', email: 'cust@test.invalid', message: 'Sent before I signed up', consentToContact: true, source: 'WEB_ENQUIRY' });
    const { viewing, leadId } = await requestViewing(h.ctx, customer, { propertyId: p.id, startsAt: '2027-03-03T06:00:00Z', name: 'Test Customer', phone: '254722000000', email: 'cust@test.invalid', note: 'My private note' });
    await addFavourite(h.ctx, customer, p.id);
    await h.store.set(COLLECTIONS.payments, 'pay1', { paymentId: 'pay1', customerUid: 'cust', status: 'SUCCESSFUL', msisdn: '254722000000', initiatedAt: '2027-02-01T00:00:00Z' });
    await expect(eraseAccount(h.ctx, admin, 'cust')).rejects.toThrow(/No open deletion request/);
    await requestAccountDeletion(h.ctx, customer);
    expect((await listErasureRequests(h.ctx, admin))[0]!.blockers).toEqual([expect.stringMatching(/upcoming viewing/)]);
    await expect(eraseAccount(h.ctx, admin, 'cust')).rejects.toThrow(/upcoming viewing/);
    await actOnViewing(h.ctx, customer, viewing.id, { action: 'CANCEL', reason: 'Closing my account' });
    await expect(eraseAccount(h.ctx, agencyAdmin, 'cust')).rejects.toThrow(/permission/);
    expect(await eraseAccount(h.ctx, admin, 'cust')).toMatchObject({ favourites: 1, leads: 2, enquiries: 2, viewings: 1, identity: 'NOT_CONFIGURED' });

    expect(await h.store.get<UserProfile>(COLLECTIONS.users, 'cust')).toMatchObject({ status: 'DELETED', phone: null, displayName: 'Erased customer' });
    expect(await h.store.get<Lead>(COLLECTIONS.leads, leadId)).toMatchObject({ name: 'Erased customer', phone: null, email: null, customerUid: null });
    expect(await h.store.get<Viewing>(COLLECTIONS.viewings, viewing.id)).toMatchObject({ customerPhone: null });
    for (const c of [COLLECTIONS.leads, COLLECTIONS.enquiries, COLLECTIONS.viewings, COLLECTIONS.crmActivities]) expect(JSON.stringify(await h.store.query(c))).not.toMatch(/254722000000|cust@test|private note|before I signed up/i);
    expect(await h.store.get<Payment>(COLLECTIONS.payments, 'pay1')).toMatchObject({ msisdn: '254722000000' });
  });
});

describe('Automation settings', () => {
  it('applies an administrator’s change to the next event', async () => {
    await expect(updateRule(h.ctx, agencyAdmin, 'rule_first_contact_task', { enabled: false, actions: [] })).rejects.toThrow(/permission/);
    await expect(updateRule(h.ctx, admin, 'rule_first_contact_task', { enabled: true, actions: [{ index: 0, channels: ['EMAIL'] }] })).rejects.toThrow(/does not apply/);
    await updateRule(h.ctx, admin, 'rule_first_contact_task', { enabled: false, actions: [] });
    await createManualLead(h.ctx, agentA, manualLeadSchema.parse({ name: 'Test Phone', phone: '0733000400', source: 'PHONE', consentToContact: true }));
    expect(await h.store.count(COLLECTIONS.crmTasks)).toBe(0);
    await updateRule(h.ctx, admin, 'rule_first_contact_task', { enabled: true, actions: [{ index: 0, dueInMinutes: 15 }] });
    await createManualLead(h.ctx, agentA, manualLeadSchema.parse({ name: 'Test Phone', phone: '0733000401', source: 'PHONE', consentToContact: true }));
    expect((await h.store.query<{ dueAt: string }>(COLLECTIONS.crmTasks))[0]!.dueAt).toBe('2027-03-01T06:15:00.000Z');
    expect((await automationOverview(h.ctx, admin)).rules.length).toBeGreaterThan(15);
  });
});
