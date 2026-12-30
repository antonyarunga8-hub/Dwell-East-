import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { deleteObject, getBytes, listAll, ref, uploadString } from 'firebase/storage';

// Runs against the Firestore + Storage emulators (demo project, synthetic data only). `pnpm test:rules`.
let env: RulesTestEnvironment;
const dir = import.meta.dirname;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-dwell-east',
    firestore: { rules: readFileSync(resolve(dir, '../firestore.rules'), 'utf8') },
    storage: { rules: readFileSync(resolve(dir, '../storage.rules'), 'utf8') },
  });
});
afterAll(() => env.cleanup());

/** One synthetic user per role; agents belong to two different agencies to exercise isolation. */
const USERS = {
  customer: { roles: ['CUSTOMER'], agencyId: null },
  agentA: { roles: ['CUSTOMER', 'AGENT'], agencyId: 'agcA' },
  agentB: { roles: ['CUSTOMER', 'AGENT'], agencyId: 'agcB' },
  agencyAdminA: { roles: ['CUSTOMER', 'AGENT', 'AGENCY_ADMIN'], agencyId: 'agcA' },
  editor: { roles: ['CUSTOMER', 'CONTENT_EDITOR'], agencyId: null },
  publisher: { roles: ['CUSTOMER', 'CONTENT_PUBLISHER'], agencyId: null },
  sourcing: { roles: ['CUSTOMER', 'SOURCING_OFFICER'], agencyId: null },
  sourcingManager: { roles: ['CUSTOMER', 'SOURCING_MANAGER'], agencyId: null },
  marketer: { roles: ['CUSTOMER', 'MARKETING_SPECIALIST'], agencyId: null },
  marketingManager: { roles: ['CUSTOMER', 'MARKETING_MANAGER'], agencyId: null },
  platformAdmin: { roles: ['PLATFORM_ADMIN'], agencyId: null },
  superAdmin: { roles: ['SUPER_ADMIN'], agencyId: null },
} as const;
/** Marketing and sourcing records. Seeded, so a refusal is not just a missing document. */
const MARKETING = [
  'marketing_plans/x1', 'marketing_niches/x1', 'niche_evidence/x1', 'marketing_post_revisions/x1', 'marketing_comments/x1', 'ai_runs/x1',
  'ai_usage/x1', 'campaigns/x1', 'campaign_spend/x1', 'campaign_stages/x1', 'campaign_reports/x1', 'marketing_posts/x1',
  'marketing_emails/x1', 'marketing_deliveries/x1', 'marketing_responsibilities/x1', 'marketing_tasks/x1', 'marketing_consents/x1', 'marketing_connections/x1',
  'publish_attempts/x1', 'job_states/x1', 'job_runs/x1', 'commissions/x1', 'sourcing_opportunities/x1', 'sourcing_activities/x1',
  'media_assets/x1', 'verification_records/x1', 'push_tokens/x1', 'enquiries/x1', 'saved_searches/x1',
];
type Who = keyof typeof USERS;
const ALL = Object.keys(USERS) as Who[];

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const [uid, u] of Object.entries(USERS)) await setDoc(doc(db, `users/${uid}`), { uid, ...u });
    await setDoc(doc(db, 'locations/loc_kilimani'), { slug: 'kilimani', name: 'Kilimani' });
    await setDoc(doc(db, 'properties/p_live'), { status: 'AVAILABLE', title: 'Test listing', agencyId: 'agcA', addressLine: 'private', ownerUid: 'agentA' });
    await setDoc(doc(db, 'properties/p_draft'), { status: 'DRAFT', title: 'Draft', agencyId: 'agcA', ownerUid: 'agentA' });
    await setDoc(doc(db, 'notifications/n_cust'), { recipientUid: 'customer', channel: 'IN_APP', title: 'x' });
    await setDoc(doc(db, 'favourites/customer_p_live'), { uid: 'customer', propertyId: 'p_live' });
    await setDoc(doc(db, 'agencies/agcA'), { name: 'A' });
    await setDoc(doc(db, 'agencies/agcB'), { name: 'B' });
    await setDoc(doc(db, 'leads/l_A'), { agencyId: 'agcA', ownerAgentId: 'agentA', customerUid: 'customer' });
    await setDoc(doc(db, 'leads/l_B'), { agencyId: 'agcB', ownerAgentId: 'agentB', customerUid: 'customer' });
    await setDoc(doc(db, 'crm_activities/act1'), { leadId: 'l_A', agencyId: 'agcA' });
    await setDoc(doc(db, 'crm_tasks/t1'), { leadId: 'l_A', assigneeUid: 'agentA' });
    await setDoc(doc(db, 'viewing_requests/v1'), { customerUid: 'customer', agentId: 'agentA' });
    await setDoc(doc(db, 'agent_slots/agentA_2027'), { viewingId: 'v1' });
    await setDoc(doc(db, 'payments/pay1'), { customerUid: 'customer', status: 'PENDING' });
    await setDoc(doc(db, 'payment_receipts/R1'), { paymentId: 'pay1' });
    await setDoc(doc(db, 'payment_events/pe1'), { paymentId: 'pay1' });
    await setDoc(doc(db, 'cms_documents/c1'), { status: 'DRAFT' });
    await setDoc(doc(db, 'audit_logs/a1'), { action: 'x' });
    await setDoc(doc(db, 'support_tickets/s1'), { uid: 'customer' });
    await setDoc(doc(db, 'platform_settings/payments'), { viewingDepositMinor: 100 });
    await Promise.all(MARKETING.map((p) => setDoc(doc(db, p), { byUid: 'marketer', status: 'DRAFT' })));
  });
});

const anon = () => env.unauthenticatedContext().firestore();
/** Tokens also carry forged admin-looking claims: rules must ignore them. */
const as = (uid: Who) => env.authenticatedContext(uid, { roles: USERS[uid].roles, admin: true, agencyId: USERS[uid].agencyId }).firestore();
const everyone = () => [env.unauthenticatedContext(), ...ALL.map((w) => env.authenticatedContext(w, { roles: USERS[w].roles, admin: true }))];

const SERVER_ONLY = [
  ...MARKETING,
  'properties/p_live', 'properties/p_draft', 'agencies/agcA', 'agencies/agcB', 'leads/l_A', 'leads/l_B', 'crm_activities/act1', 'crm_tasks/t1',
  'viewing_requests/v1', 'agent_slots/agentA_2027', 'payments/pay1', 'payment_receipts/R1', 'payment_events/pe1', 'cms_documents/c1',
  'audit_logs/a1', 'support_tickets/s1', 'platform_settings/payments',
];

describe('public reference data', () => {
  it('anyone can read locations', () => assertSucceeds(getDoc(doc(anon(), 'locations/loc_kilimani'))));
  it('nobody can write locations', async () => {
    for (const w of ALL) await assertFails(setDoc(doc(as(w), 'locations/loc_new'), { name: 'x' }));
  });
});

describe('listings are API-only (documents contain private fields)', () => {
  it('anonymous users cannot read listing documents directly', async () => {
    await assertFails(getDoc(doc(anon(), 'properties/p_live')));
    await assertFails(getDocs(query(collection(anon(), 'properties'), where('status', '==', 'AVAILABLE'), limit(20))));
  });
  it('no role can read, create, edit or publish listings directly', async () => {
    for (const w of ALL) {
      await assertFails(getDoc(doc(as(w), 'properties/p_draft')));
      await assertFails(setDoc(doc(as(w), 'properties/new'), { status: 'AVAILABLE' }));
      await assertFails(updateDoc(doc(as(w), 'properties/p_draft'), { status: 'AVAILABLE' }));
    }
  });
});

describe('own user data', () => {
  it('every role reads only its own profile', async () => {
    for (const w of ALL) {
      await assertSucceeds(getDoc(doc(as(w), `users/${w}`)));
      await assertFails(getDoc(doc(as(w), `users/${w === 'customer' ? 'agentA' : 'customer'}`)));
    }
  });
  it('no role can list users or change roles, even its own', async () => {
    for (const w of ALL) {
      await assertFails(getDocs(query(collection(as(w), 'users'), limit(10))));
      await assertFails(updateDoc(doc(as(w), `users/${w}`), { roles: ['SUPER_ADMIN'] }));
    }
  });
  it('own notifications and favourites only', async () => {
    await assertSucceeds(getDoc(doc(as('customer'), 'notifications/n_cust')));
    await assertSucceeds(getDocs(query(collection(as('customer'), 'notifications'), where('recipientUid', '==', 'customer'), limit(50))));
    await assertSucceeds(getDoc(doc(as('customer'), 'favourites/customer_p_live')));
    for (const w of ALL.filter((x) => x !== 'customer')) {
      await assertFails(getDoc(doc(as(w), 'notifications/n_cust')));
      await assertFails(getDoc(doc(as(w), 'favourites/customer_p_live')));
    }
    await assertFails(getDocs(query(collection(as('customer'), 'notifications'), where('recipientUid', '==', 'customer'), limit(500))));
    await assertFails(setDoc(doc(as('customer'), 'favourites/customer_p_draft'), { uid: 'customer', propertyId: 'p_draft' }));
    await assertFails(updateDoc(doc(as('customer'), 'notifications/n_cust'), { status: 'READ' }));
  });
  it('anonymous users get nothing private', async () => {
    await assertFails(getDoc(doc(anon(), 'users/customer')));
    await assertFails(getDoc(doc(anon(), 'notifications/n_cust')));
  });
});

describe('server-only collections deny every role (CRM, payments, CMS, audit, agencies)', () => {
  for (const path of SERVER_ONLY) {
    it(`${path}: no client read or write for any role`, async () => {
      await assertFails(getDoc(doc(anon(), path)));
      await Promise.all(ALL.flatMap((w) => { const d = doc(as(w), path); return [assertFails(getDoc(d)), assertFails(setDoc(d, { tampered: true })), assertFails(deleteDoc(d))]; }));
    });
  }
  it('cross-agency: agency A staff cannot read agency B leads (nor their own, which are API-only)', async () => {
    await assertFails(getDoc(doc(as('agentA'), 'leads/l_B')));
    await assertFails(getDoc(doc(as('agencyAdminA'), 'leads/l_B')));
    await assertFails(getDocs(query(collection(as('agencyAdminA'), 'leads'), where('agencyId', '==', 'agcB'), limit(10))));
  });
  it('customers cannot forge a payment confirmation or a receipt', async () => {
    await assertFails(updateDoc(doc(as('customer'), 'payments/pay1'), { status: 'SUCCESSFUL' }));
    await assertFails(setDoc(doc(as('customer'), 'payment_receipts/FAKE123'), { paymentId: 'pay1' }));
  });
  it('admins cannot bypass the API (audit trail) via the client SDK', async () => {
    await assertFails(updateDoc(doc(as('superAdmin'), 'platform_settings/payments'), { viewingDepositMinor: 1 }));
    await assertFails(deleteDoc(doc(as('platformAdmin'), 'audit_logs/a1')));
    await assertFails(updateDoc(doc(as('editor'), 'cms_documents/c1'), { status: 'PUBLISHED' }));
  });
});

describe('storage', () => {
  it('nobody can upload, replace or delete a file directly', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await uploadString(ref(ctx.storage(), 'property-media/u1/a.jpg'), 'img'); });
    await Promise.all(everyone().flatMap((c) => [...['property-media/u1/new.jpg', 'cms-media/u1/new.jpg', 'property-media/u1/a.jpg', 'private/new.pdf'].map((path) => assertFails(uploadString(ref(c.storage(), path), 'data'))), assertFails(deleteObject(ref(c.storage(), 'property-media/u1/a.jpg')))]));
  });
  it('nobody can list a folder, so unpublished files cannot be found by browsing', async () => {
    await Promise.all(everyone().flatMap((c) => ['property-media/u1', 'cms-media/u1', 'private'].map((path) => assertFails(listAll(ref(c.storage(), path))))));
  });
  it('published listing and CMS media are publicly readable', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await uploadString(ref(ctx.storage(), 'property-media/u1/a.jpg'), 'img');
      await uploadString(ref(ctx.storage(), 'cms-media/u1/b.jpg'), 'img');
    });
    await assertSucceeds(getBytes(ref(env.unauthenticatedContext().storage(), 'property-media/u1/a.jpg')));
    await assertSucceeds(getBytes(ref(env.unauthenticatedContext().storage(), 'cms-media/u1/b.jpg')));
  });
  it('other paths are private', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await uploadString(ref(ctx.storage(), 'private/evidence.pdf'), 'doc'); });
    await Promise.all(everyone().map((c) => assertFails(getBytes(ref(c.storage(), 'private/evidence.pdf')))));
  });
});
