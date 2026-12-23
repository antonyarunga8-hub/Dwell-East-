import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, limit, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { ref, uploadString, getBytes } from 'firebase/storage';

// Runs against the Firestore + Storage emulators (demo project, no real data). `pnpm test:rules`.
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-dwell-east',
    firestore: { rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8') },
    storage: { rules: readFileSync(resolve(__dirname, '../storage.rules'), 'utf8') },
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'properties/p_live'), { status: 'AVAILABLE', title: 'Test listing' });
    await setDoc(doc(db, 'properties/p_draft'), { status: 'DRAFT', title: 'Draft' });
    await setDoc(doc(db, 'users/alice'), { uid: 'alice', roles: ['CUSTOMER'] });
    await setDoc(doc(db, 'users/bob'), { uid: 'bob', roles: ['CUSTOMER'] });
    await setDoc(doc(db, 'notifications/n1'), { recipientUid: 'alice', channel: 'IN_APP', title: 'x' });
    await setDoc(doc(db, 'leads/l1'), { customerUid: 'alice', assignedAgentId: 'agt1' });
    await setDoc(doc(db, 'payments/pay1'), { customerUid: 'alice', status: 'SUCCESSFUL' });
    await setDoc(doc(db, 'payment_receipts/R1'), { paymentId: 'pay1' });
    await setDoc(doc(db, 'cms_documents/c1'), { status: 'DRAFT' });
    await setDoc(doc(db, 'audit_logs/a1'), { action: 'x' });
  });
});

const anon = () => env.unauthenticatedContext().firestore();
const as = (uid: string) => env.authenticatedContext(uid).firestore();

describe('public marketplace', () => {
  it('anyone can read an available listing', () => assertSucceeds(getDoc(doc(anon(), 'properties/p_live'))));
  it('nobody can read a draft listing directly', () => assertFails(getDoc(doc(as('alice'), 'properties/p_draft'))));
  it('bounded list of available listings is allowed', () => assertSucceeds(getDocs(query(collection(anon(), 'properties'), where('status', '==', 'AVAILABLE'), limit(20)))));
  it('unbounded or non-public list is denied', async () => {
    await assertFails(getDocs(query(collection(anon(), 'properties'), limit(20))));
    await assertFails(getDocs(query(collection(anon(), 'properties'), where('status', '==', 'AVAILABLE'), limit(500))));
  });
  it('clients cannot write listings', () => assertFails(setDoc(doc(as('alice'), 'properties/new'), { status: 'AVAILABLE' })));
});

describe('user data', () => {
  it('user reads own profile only', async () => {
    await assertSucceeds(getDoc(doc(as('alice'), 'users/alice')));
    await assertFails(getDoc(doc(as('alice'), 'users/bob')));
  });
  it('user cannot escalate own roles', () => assertFails(updateDoc(doc(as('alice'), 'users/alice'), { roles: ['SUPER_ADMIN'] })));
  it('own notifications readable, others not', async () => {
    await assertSucceeds(getDoc(doc(as('alice'), 'notifications/n1')));
    await assertFails(getDoc(doc(as('bob'), 'notifications/n1')));
  });
});

describe('server-only collections', () => {
  for (const path of ['leads/l1', 'payments/pay1', 'payment_receipts/R1', 'cms_documents/c1', 'audit_logs/a1']) {
    it(`${path} is not client-readable even by its subject`, () => assertFails(getDoc(doc(as('alice'), path))));
    it(`${path} is not client-writable`, () => assertFails(setDoc(doc(as('alice'), path), { tampered: true })));
  }
  it('cannot forge a payment confirmation', () => assertFails(updateDoc(doc(as('alice'), 'payments/pay1'), { status: 'SUCCESSFUL' })));
});

describe('storage', () => {
  it('clients cannot upload directly', () => assertFails(uploadString(ref(env.authenticatedContext('alice').storage(), 'property-media/alice/x.jpg'), 'data')));
  it('published listing media is publicly readable', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await uploadString(ref(ctx.storage(), 'property-media/u1/a.jpg'), 'img'); });
    await assertSucceeds(getBytes(ref(env.unauthenticatedContext().storage(), 'property-media/u1/a.jpg')));
  });
  it('other paths are private', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await uploadString(ref(ctx.storage(), 'private/evidence.pdf'), 'doc'); });
    await assertFails(getBytes(ref(env.authenticatedContext('alice').storage(), 'private/evidence.pdf')));
  });
});
