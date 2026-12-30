import { MemoryBlobStore } from '../integrations/blob';
/**
 * TEST HARNESS — builds a ServiceContext over the in-memory store with recording test doubles (Fake*) for external
 * providers. These doubles exist only in tests and are never wired into the running application.
 */
import { loadServerEnv } from '@dwell-east/config';
import type { Actor, Agent, Agency, UserProfile, Role } from '@dwell-east/domain';
import type { ServiceContext } from '../context';
import { MemoryStore } from '../store/memory';
import { COLLECTIONS } from '../store/types';
import type { DarajaGateway, StkPushRequest } from '../integrations/daraja';

export class FakeDaraja implements DarajaGateway {
  readonly environment = 'sandbox' as const;
  pushes: StkPushRequest[] = [];
  queryResult: { resultCode: number | null; resultDesc: string } = { resultCode: null, resultDesc: 'pending' };
  fail = false;
  async stkPush(req: StkPushRequest) {
    if (this.fail) throw new Error('network down');
    this.pushes.push(req);
    const n = this.pushes.length;
    return { merchantRequestId: `mr_${n}`, checkoutRequestId: `ws_CO_TEST_${n}`, responseCode: '0', responseDescription: 'Success. Request accepted for processing', customerMessage: 'ok' };
  }
  async stkQuery() {
    return { ...this.queryResult, raw: this.queryResult };
  }
}

export function makeHarness(envOverrides: Record<string, string> = {}) {
  const store = new MemoryStore();
  let now = new Date('2027-03-01T06:00:00.000Z'); // 09:00 EAT
  const revalidated: string[] = [];
  const daraja = new FakeDaraja();
  const env = loadServerEnv({ APP_ENV: 'test', DATA_STORE: 'memory', PAYMENTS_ENABLED: 'true', DARAJA_CALLBACK_TOKEN: 'cb_token_for_tests_only_123456', ...envOverrides });
  const ctx: ServiceContext = {
    store,
    env,
    now: () => now,
    integrations: { daraja, whatsapp: null, email: null, push: null, marketing: {}, ai: null },
    blobs: new MemoryBlobStore('http://localhost:3000'),
    deleteIdentity: null,
    revalidate: (tags) => revalidated.push(...tags),
  };
  return { ctx, store, daraja, revalidated, setNow: (d: Date | string) => (now = new Date(d)), advance: (ms: number) => (now = new Date(now.getTime() + ms)) };
}

/** Test fixtures — clearly synthetic (.invalid emails, "Test" names). */
export async function seedUser(ctx: ServiceContext, uid: string, roles: Role[], extra: Partial<UserProfile> = {}): Promise<Actor> {
  const now = ctx.now().toISOString();
  const p: UserProfile = {
    uid, email: `${uid}@test.invalid`, displayName: `Test ${uid}`, phone: null, roles, agencyId: null, agentId: null, status: 'ACTIVE',
    notificationPreferences: { IN_APP: true, EMAIL: true, WHATSAPP: false, PUSH: true, marketing: false }, whatsappOptIn: { granted: false, at: null },
    consents: { termsVersion: 't', privacyVersion: 'p', acceptedAt: now }, createdAt: now, updatedAt: now, ...extra,
  };
  await ctx.store.set(COLLECTIONS.users, uid, p);
  return { uid, roles: p.roles, agencyId: p.agencyId, agentId: p.agentId, emailVerified: true };
}

export async function seedAgency(ctx: ServiceContext, id: string, routing: Agency['routing'] = { strategy: 'LISTING_AGENT', fallback: 'ROUND_ROBIN', escalationMinutes: 60 }) {
  const now = ctx.now().toISOString();
  const a: Agency = { id, slug: id, name: `Test Agency ${id}`, description: 'Test agency', logoUrl: null, email: `${id}@test.invalid`, phone: '254700000000', registrationNumber: null, verification: 'UNVERIFIED', status: 'ACTIVE', routing, createdAt: now, updatedAt: now };
  await ctx.store.set(COLLECTIONS.agencies, id, a);
  return a;
}

export async function seedAgent(ctx: ServiceContext, uid: string, agentId: string, agencyId: string | null, roles: Role[] = ['CUSTOMER', 'AGENT']): Promise<Actor> {
  const actor = await seedUser(ctx, uid, roles, { agencyId, agentId });
  const now = ctx.now().toISOString();
  const agent: Agent = { id: agentId, uid, slug: agentId, displayName: `Agent ${agentId}`, bio: '', photoUrl: null, phone: '254711111111', email: `${uid}@test.invalid`, agencyId, licenceNumber: null, verification: 'UNVERIFIED', active: true, acceptingLeads: true, serviceLocationIds: [], openLeadCount: 0, lastAssignedAt: null, createdAt: now, updatedAt: now };
  await ctx.store.set(COLLECTIONS.agents, agentId, agent);
  return actor;
}

export const validListing = {
  title: 'Two bedroom apartment near Yaya Centre',
  description: 'Test listing description. '.repeat(5),
  listingType: 'RENT' as const,
  propertyType: 'APARTMENT' as const,
  price: 85000,
  currency: 'KES' as const,
  pricePeriod: 'MONTH' as const,
  bedrooms: 2,
  bathrooms: 2,
  sizeSqm: 110,
  furnishing: 'UNFURNISHED' as const,
  amenities: ['PARKING' as const, 'LIFT' as const],
  locationId: 'loc_kilimani',
  estate: 'Test Estate',
  addressLine: null,
  geo: null,
  availableFrom: null,
  media: [{ id: 'm1', url: 'https://storage.googleapis.com/test/fixture.jpg', storagePath: 'test/fixture.jpg', width: 1600, height: 1067, alt: 'Living room (test fixture)', order: 0, rightsAttested: true as const }],
};
