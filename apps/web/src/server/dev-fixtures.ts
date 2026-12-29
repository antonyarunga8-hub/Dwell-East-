import 'server-only';
import type { Agency, Agent, Role, UserProfile } from '@dwell-east/domain';
import type { ServiceContext } from './context';
import { COLLECTIONS } from './store/types';
import { changePropertyStatus, createProperty, moderateProperty } from './services/properties';

/**
 * DEVELOPMENT FIXTURES — synthetic accounts and listings for local testing only.
 * Every record is visibly labelled ("Dev …", "[DEV FIXTURE]", *.invalid emails) so it can never be mistaken for real
 * inventory. The seed endpoint refuses to run against Firestore or outside development/test.
 */
export const DEV_USERS: { uid: string; name: string; roles: Role[]; agent?: boolean }[] = [
  { uid: 'dev-customer', name: 'Dev Customer', roles: ['CUSTOMER'] },
  { uid: 'dev-agent', name: 'Dev Agent', roles: ['CUSTOMER', 'AGENT'], agent: true },
  { uid: 'dev-agency-admin', name: 'Dev Agency Admin', roles: ['CUSTOMER', 'AGENT', 'AGENCY_ADMIN'], agent: true },
  { uid: 'dev-editor', name: 'Dev Content Editor', roles: ['CUSTOMER', 'CONTENT_EDITOR'] },
  { uid: 'dev-publisher', name: 'Dev Content Publisher', roles: ['CUSTOMER', 'CONTENT_PUBLISHER'] },
  { uid: 'dev-sourcing', name: 'Dev Sourcing Officer', roles: ['CUSTOMER', 'SOURCING_OFFICER'] },
  { uid: 'dev-sourcing-manager', name: 'Dev Sourcing Manager', roles: ['CUSTOMER', 'SOURCING_MANAGER'] },
  { uid: 'dev-marketing', name: 'Dev Marketing Specialist', roles: ['CUSTOMER', 'MARKETING_SPECIALIST'] },
  { uid: 'dev-marketing-manager', name: 'Dev Marketing Manager', roles: ['CUSTOMER', 'MARKETING_MANAGER'] },
  { uid: 'dev-admin', name: 'Dev Platform Admin', roles: ['PLATFORM_ADMIN'] },
  { uid: 'dev-super', name: 'Dev Super Admin', roles: ['SUPER_ADMIN'] },
];

const DEV_AGENCY_ID = 'agc_dev_fixture';

/** Test data exists only in the in-memory store of a development or test deployment. */
export const fixturesAllowed = (ctx: ServiceContext) =>
  ctx.env.DEV_AUTH_ENABLED && (ctx.env.APP_ENV === 'development' || ctx.env.APP_ENV === 'test') && ctx.store.kind === 'memory';

export async function seedDevelopmentFixtures(ctx: ServiceContext, withListings: boolean) {
  const now = ctx.now().toISOString();
  const agency: Agency = {
    id: DEV_AGENCY_ID, slug: 'dev-fixture-agency', name: '[DEV FIXTURE] Agency', description: 'Development fixture agency — not a real business.', logoUrl: null,
    email: 'agency@dev.invalid', phone: '254700000000', registrationNumber: null, verification: 'UNVERIFIED', status: 'ACTIVE',
    routing: { strategy: 'LISTING_AGENT', fallback: 'ROUND_ROBIN', escalationMinutes: 60 }, createdAt: now, updatedAt: now,
  };
  await ctx.store.set(COLLECTIONS.agencies, agency.id, agency);
  for (const u of DEV_USERS) {
    const agentId = u.agent ? `agt_${u.uid.replace(/-/g, '_')}` : null;
    const profile: UserProfile = {
      uid: u.uid, email: `${u.uid}@dev.invalid`, displayName: u.name, phone: '254700000001', roles: u.roles, agencyId: agentId ? DEV_AGENCY_ID : null, agentId, status: 'ACTIVE',
      notificationPreferences: { IN_APP: true, EMAIL: false, WHATSAPP: false, PUSH: false, marketing: false }, whatsappOptIn: { granted: false, at: null },
      consents: { termsVersion: 'dev', privacyVersion: 'dev', acceptedAt: now }, createdAt: now, updatedAt: now,
    };
    await ctx.store.set(COLLECTIONS.users, u.uid, profile);
    if (agentId) {
      const agent: Agent = {
        id: agentId, uid: u.uid, slug: u.uid, displayName: u.name, bio: 'Development fixture agent.', photoUrl: null, phone: '254700000001', email: profile.email,
        agencyId: DEV_AGENCY_ID, licenceNumber: null, verification: 'UNVERIFIED', active: true, acceptingLeads: true, serviceLocationIds: [], openLeadCount: 0, lastAssignedAt: null, createdAt: now, updatedAt: now,
      };
      await ctx.store.set(COLLECTIONS.agents, agentId, agent);
    }
  }
  const listingIds: string[] = [];
  if (withListings) {
    const agentActor = { uid: 'dev-agent', roles: ['CUSTOMER', 'AGENT'] as Role[], agencyId: DEV_AGENCY_ID, agentId: 'agt_dev_agent' };
    const adminActor = { uid: 'dev-admin', roles: ['PLATFORM_ADMIN'] as Role[] };
    const specs = [
      { locationId: 'loc_kilimani', listingType: 'RENT' as const, price: 95000, bedrooms: 2, propertyType: 'APARTMENT' as const },
      { locationId: 'loc_westlands', listingType: 'RENT' as const, price: 160000, bedrooms: 3, propertyType: 'APARTMENT' as const },
      { locationId: 'loc_karen', listingType: 'SALE' as const, price: 68000000, bedrooms: 4, propertyType: 'HOUSE' as const },
    ];
    for (const [i, s] of specs.entries()) {
      const p = await createProperty(ctx, agentActor, {
        title: `[DEV FIXTURE] Test listing ${i + 1} — not real inventory`,
        description: 'This is a development fixture used to exercise search, enquiries and viewings. It does not represent a real property and must never appear in production.',
        listingType: s.listingType, propertyType: s.propertyType, price: s.price, currency: 'KES', pricePeriod: s.listingType === 'RENT' ? 'MONTH' : 'TOTAL',
        bedrooms: s.bedrooms, bathrooms: s.bedrooms, sizeSqm: null, furnishing: 'UNFURNISHED', amenities: ['PARKING', 'SECURITY_24H'], locationId: s.locationId,
        estate: null, addressLine: null, geo: null, availableFrom: null,
        // Placeholder media is a neutral SVG served by the app, explicitly labelled as a fixture.
        media: [{ id: `dev_m_${i}`, url: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'}/api/dev/placeholder.svg`, storagePath: 'fixtures/placeholder.svg', width: 1600, height: 1000, alt: 'Development fixture placeholder image', order: 0, rightsAttested: true }],
      });
      await changePropertyStatus(ctx, agentActor, p.id, 'PENDING_REVIEW');
      await moderateProperty(ctx, adminActor, p.id, { decision: 'APPROVE', verification: 'UNCHANGED' });
      listingIds.push(p.id);
    }
  }
  return { users: DEV_USERS.map((u) => ({ uid: u.uid, name: u.name, roles: u.roles })), agencyId: DEV_AGENCY_ID, listingIds };
}
