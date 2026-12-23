import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { ref, uploadString, getBytes } from 'firebase/storage';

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
  platformAdmin: { roles: ['PLATFORM_ADMIN'], agencyId: null },
  superAdmin: { roles: ['SUPER_ADMIN'], agencyId: null },
} as const;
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
  });
});

const anon = () => env.unauthenticatedContext().firestore();
/** Tokens also carry forged admin-looking claims: rules must ignore them. */
const as = (uid: Who) => env.authenticatedContext(uid, { roles: USERS[uid].roles, admin: true, agencyId: USERS[uid].agencyId }).firestore();

const SERVER_ONLY = [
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
      for (const w of ALL) {
        await assertFails(getDoc(doc(as(w), path)));
        await assertFails(setDoc(doc(as(w), path), { tampered: true }));
        await assertFails(deleteDoc(doc(as(w), path)));
      }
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
  it('no role can upload directly', async () => {
    for (const w of ALL) await assertFails(uploadString(ref(env.authenticatedContext(w).storage(), `property-media/${w}/x.jpg`), 'data'));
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
    await assertFails(getBytes(ref(env.authenticatedContext('superAdmin').storage(), 'private/evidence.pdf')));
  });
});
