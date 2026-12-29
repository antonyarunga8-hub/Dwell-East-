import {
  DomainError, PROPERTY_TRANSITIONS, assertTransition, rolesAllowedForPropertyTransition, REFERENCE_LOCATIONS, hasPublicPage,
  type Actor, type Property, type PropertyStatus, type Location, type Agent, type Agency, type PropertyStatusHistory,
} from '@dwell-east/domain';
import { canChangePropertyStatus, canEditProperty, hasPermission, requirePermission } from '@dwell-east/permissions';
import type { PropertyInput } from '@dwell-east/validation';
import type { PublicProperty, PropertyDetail, PublicAgent, PublicAgency } from '@dwell-east/contracts';
import { newId, newListingReference, slugify, toMinorUnits } from '@dwell-east/utilities';
import { cacheTags, type ServiceContext } from '../context';
import { COLLECTIONS, type Tx } from '../store/types';
import { auditEntry, auditTx } from './audit';
import { dispatchEvents, makeEvent, recordEventTx } from './events';

export function toPublicProperty(p: Property): PublicProperty {
  const { id, slug, reference, title, description, listingType, propertyType, status, priceMinor, currency, pricePeriod, bedrooms, bathrooms, sizeSqm, furnishing, amenities, locationId, locationLabel, estate, geo, media, agentId, agencyId, verification, availableFrom, featured, publishedAt, updatedAt } = p;
  return { id, slug, reference, title, description, listingType, propertyType, status, priceMinor, currency, pricePeriod, bedrooms, bathrooms, sizeSqm, furnishing, amenities, locationId, locationLabel, estate, geo, media, agentId, agencyId, verification, availableFrom, featured, publishedAt, updatedAt };
}

export function toPublicAgent(a: Agent, withContact = false): PublicAgent {
  const base: PublicAgent = { id: a.id, slug: a.slug, displayName: a.displayName, bio: a.bio, photoUrl: a.photoUrl, agencyId: a.agencyId, verification: a.verification, serviceLocationIds: a.serviceLocationIds };
  return withContact ? { ...base, phone: a.phone, email: a.email } : base;
}
export const toPublicAgency = (a: Agency): PublicAgency => ({ id: a.id, slug: a.slug, name: a.name, description: a.description, logoUrl: a.logoUrl, verification: a.verification });

export async function getLocation(ctx: ServiceContext, id: string): Promise<Location | null> {
  return (await ctx.store.get<Location>(COLLECTIONS.locations, id)) ?? REFERENCE_LOCATIONS.find((l) => l.id === id) ?? null;
}
export async function allLocations(ctx: ServiceContext): Promise<Location[]> {
  const stored = await ctx.store.query<Location>(COLLECTIONS.locations, { limit: 2000 });
  return stored.length ? stored : [...REFERENCE_LOCATIONS];
}

function tokens(...parts: (string | null | undefined)[]): string[] {
  const set = new Set<string>();
  for (const part of parts) for (const t of (part ?? '').toLowerCase().split(/[^a-z0-9]+/)) if (t.length >= 2) set.add(t);
  return [...set].slice(0, 60);
}

function invalidate(ctx: ServiceContext, p: Pick<Property, 'id' | 'slug' | 'agentId' | 'locationPath'>, locations: Location[]) {
  const slugs = p.locationPath.map((id) => locations.find((l) => l.id === id)?.slug).filter(Boolean) as string[];
  ctx.revalidate([cacheTags.property(p.id), cacheTags.property(p.slug), cacheTags.search, cacheTags.sitemap, cacheTags.homepage, cacheTags.agent(p.agentId), ...slugs.map(cacheTags.location)]);
}

async function resolveAgentForActor(ctx: ServiceContext, actor: Actor): Promise<Agent> {
  if (!actor.agentId) throw new DomainError('FORBIDDEN', 'An agent profile is required to list properties');
  const agent = await ctx.store.get<Agent>(COLLECTIONS.agents, actor.agentId);
  if (!agent || !agent.active) throw new DomainError('FORBIDDEN', 'Agent profile is not active');
  return agent;
}

async function buildFields(ctx: ServiceContext, input: PropertyInput) {
  const location = await getLocation(ctx, input.locationId);
  if (!location) throw new DomainError('VALIDATION_FAILED', 'Unknown location');
  const locationPath = [...location.path, location.id];
  const locations = await allLocations(ctx);
  const parent = location.parentId ? locations.find((l) => l.id === location.parentId) : null;
  return {
    title: input.title, description: input.description, listingType: input.listingType, propertyType: input.propertyType,
    priceMinor: toMinorUnits(input.price), currency: input.currency, pricePeriod: input.pricePeriod, bedrooms: input.bedrooms, bathrooms: input.bathrooms,
    sizeSqm: input.sizeSqm, furnishing: input.furnishing, amenities: [...new Set(input.amenities)], locationId: location.id, locationPath,
    locationLabel: [input.estate, location.name, parent && parent.level !== 'SUB_COUNTY' ? parent.name : 'Nairobi'].filter(Boolean).join(', '),
    estate: input.estate, addressLine: input.addressLine, geo: input.geo, media: [...input.media].sort((a, b) => a.order - b.order),
    availableFrom: input.availableFrom, searchTokens: tokens(input.title, input.estate, location.name, ...location.aliases),
  };
}

/** Build a DRAFT listing owned by `agent`. Every route to a listing starts here, so none can skip moderation. */
export async function buildDraft(ctx: ServiceContext, agent: Agent, input: PropertyInput, sourcingOpportunityId: string | null = null): Promise<Property> {
  const now = ctx.now().toISOString();
  const id = newId('prop');
  const fields = await buildFields(ctx, input);
  return {
    id, slug: `${slugify(`${input.title} ${fields.locationLabel}`)}-${id.slice(-6).toLowerCase()}`, reference: newListingReference(), status: 'DRAFT', ...fields,
    agentId: agent.id, agencyId: agent.agencyId, ownerUid: agent.uid, verification: 'UNVERIFIED', verificationEvidenceIds: [], featured: false,
    rejectionReason: null, publishedAt: null, expiresAt: null, createdAt: now, updatedAt: now, version: 1, ...(sourcingOpportunityId ? { sourcingOpportunityId } : {}),
  };
}

export function createDraftTx(tx: Tx, ctx: ServiceContext, actor: Actor, property: Property) {
  tx.create(COLLECTIONS.properties, property.id, property);
  writeHistory(tx, ctx, property.id, null, 'DRAFT', actor.uid, property.sourcingOpportunityId ? `Created from sourcing opportunity ${property.sourcingOpportunityId}` : null);
  auditTx(tx, auditEntry(ctx, actor, 'property.created', { kind: 'property', id: property.id }, { after: { title: property.title, sourcingOpportunityId: property.sourcingOpportunityId ?? null }, agencyId: property.agencyId }));
}

export async function createProperty(ctx: ServiceContext, actor: Actor, input: PropertyInput): Promise<Property> {
  requirePermission(actor, 'property:create');
  const property = await buildDraft(ctx, await resolveAgentForActor(ctx, actor), input);
  await ctx.store.transaction(async (tx) => createDraftTx(tx, ctx, actor, property));
  return property;
}

export async function updateProperty(ctx: ServiceContext, actor: Actor, id: string, input: PropertyInput): Promise<Property> {
  const fields = await buildFields(ctx, input);
  const locations = await allLocations(ctx);
  const updated = await ctx.store.transaction(async (tx) => {
    const p = await tx.get<Property>(COLLECTIONS.properties, id);
    if (!p) throw new DomainError('NOT_FOUND', 'Property not found');
    if (!canEditProperty(actor, p)) throw new DomainError('FORBIDDEN', 'You cannot edit this listing');
    if (p.status === 'ARCHIVED' || p.status === 'SOLD') throw new DomainError('INVALID_TRANSITION', 'Archived or sold listings cannot be edited');
    // Price/availability/amenity edits keep a live listing live. Changing title, description, photos or location sends it
    // back to moderation (unless the editor is a moderator) so unreviewed content never goes public.
    const materialChange = p.status === 'AVAILABLE' && (p.title !== fields.title || p.description !== fields.description || JSON.stringify(p.media) !== JSON.stringify(fields.media) || p.locationId !== fields.locationId);
    const next: Property = { ...p, ...fields, status: materialChange && !hasPermission(actor, 'property:moderate') ? 'PENDING_REVIEW' : p.status, updatedAt: ctx.now().toISOString(), version: p.version + 1 };
    tx.set(COLLECTIONS.properties, id, next);
    auditTx(tx, auditEntry(ctx, actor, 'property.updated', { kind: 'property', id }, { before: { priceMinor: p.priceMinor, status: p.status }, after: { priceMinor: next.priceMinor, status: next.status }, agencyId: p.agencyId }));
    if (next.status !== p.status) writeHistory(tx, ctx, id, p.status, next.status, actor.uid, 'Material change requires re-review');
    return next;
  });
  invalidate(ctx, updated, locations);
  return updated;
}

function writeHistory(tx: Tx, ctx: ServiceContext, propertyId: string, from: PropertyStatus | null, to: PropertyStatus, actorUid: string, note: string | null) {
  const hid = newId('psh');
  tx.create(COLLECTIONS.propertyStatusHistory, hid, { id: hid, propertyId, from, to, actorUid, note, at: ctx.now().toISOString() } satisfies PropertyStatusHistory);
}

/** Generic lifecycle transition with role + ownership checks, audit, events and cache invalidation. */
export async function changePropertyStatus(ctx: ServiceContext, actor: Actor, id: string, to: PropertyStatus, note?: string, extra: Partial<Property> = {}, verification?: VerificationDecision): Promise<Property> {
  const locations = await allLocations(ctx);
  const events: ReturnType<typeof makeEvent>[] = [];
  const updated = await ctx.store.transaction(async (tx) => {
    const p = await tx.get<Property>(COLLECTIONS.properties, id);
    if (!p) throw new DomainError('NOT_FOUND', 'Property not found');
    assertTransition('Property', PROPERTY_TRANSITIONS, p.status, to);
    const allowedRoles = rolesAllowedForPropertyTransition(p.status, to);
    if (!actor.roles.some((r) => allowedRoles.includes(r))) throw new DomainError('FORBIDDEN', `Your role cannot move a listing from ${p.status} to ${to}`);
    if (!canChangePropertyStatus(actor, p)) throw new DomainError('FORBIDDEN', 'You cannot change this listing');
    if (to === 'PENDING_REVIEW' && p.media.length === 0) throw new DomainError('VALIDATION_FAILED', 'Add at least one photo before submitting for review');
    const now = ctx.now().toISOString();
    if (verification) {
      // Append-only evidence trail: a verification badge always points to who checked what, and when.
      const rec = { id: newId('ver'), propertyId: id, decision: verification.decision, evidenceNote: verification.evidenceNote, reviewerUid: actor.uid, agencyId: p.agencyId, at: now };
      tx.create(COLLECTIONS.verificationRecords, rec.id, rec);
      extra = { ...extra, verification: verification.decision, verificationEvidenceIds: [...(p.verificationEvidenceIds ?? []), rec.id] };
    }
    const next: Property = {
      ...p, ...extra, status: to, updatedAt: now, version: p.version + 1,
      publishedAt: to === 'AVAILABLE' && !p.publishedAt ? now : p.publishedAt,
      rejectionReason: to === 'REJECTED' ? (note ?? 'Not approved') : to === 'AVAILABLE' ? null : p.rejectionReason,
    };
    tx.set(COLLECTIONS.properties, id, next);
    writeHistory(tx, ctx, id, p.status, to, actor.uid, note ?? null);
    auditTx(tx, auditEntry(ctx, actor, `property.status.${to.toLowerCase()}`, { kind: 'property', id }, { before: { status: p.status }, after: { status: to, note: note ?? null }, agencyId: p.agencyId }));
    const type = to === 'PENDING_REVIEW' ? 'property.submitted' : p.status === 'PENDING_REVIEW' && to === 'AVAILABLE' ? 'property.approved' : to === 'REJECTED' ? 'property.rejected' : 'property.status_changed';
    const ev = makeEvent(ctx, type, actor.uid, { kind: 'property', id }, { propertyId: id, from: p.status, to });
    recordEventTx(tx, ev);
    events.push(ev);
    return next;
  });
  invalidate(ctx, updated, locations);
  await dispatchEvents(ctx, events);
  return updated;
}

type VerificationDecision = { decision: 'VERIFIED' | 'VERIFICATION_FAILED'; evidenceNote: string };

/**
 * Approve/reject a listing. Changing the verification badge requires an evidence note describing what was checked
 * (e.g. title deed / mandate letter / site visit); it is stored as an append-only verification record.
 */
export async function moderateProperty(ctx: ServiceContext, actor: Actor, id: string, decision: { decision: 'APPROVE' | 'REJECT'; reason?: string; verification: 'VERIFIED' | 'VERIFICATION_FAILED' | 'UNCHANGED'; evidenceNote?: string }) {
  requirePermission(actor, 'property:moderate');
  let verification: VerificationDecision | undefined;
  if (decision.verification !== 'UNCHANGED') {
    const note = decision.evidenceNote?.trim() ?? '';
    if (note.length < 20) throw new DomainError('VALIDATION_FAILED', 'Describe the evidence checked (at least 20 characters) before changing verification');
    verification = { decision: decision.verification, evidenceNote: note };
  }
  return changePropertyStatus(ctx, actor, id, decision.decision === 'APPROVE' ? 'AVAILABLE' : 'REJECTED', decision.reason, {}, verification);
}

export async function setFeatured(ctx: ServiceContext, actor: Actor, id: string, featured: boolean) {
  requirePermission(actor, 'property:feature');
  await ctx.store.update(COLLECTIONS.properties, id, { featured, updatedAt: ctx.now().toISOString() });
  ctx.revalidate([cacheTags.homepage, cacheTags.property(id)]);
}

/** Public detail. Returns null (→ 404) for drafts, pending, rejected and archived listings. */
export async function getPublicPropertyDetail(ctx: ServiceContext, idOrSlug: string): Promise<PropertyDetail | null> {
  let p = await ctx.store.get<Property>(COLLECTIONS.properties, idOrSlug);
  if (!p) p = (await ctx.store.query<Property>(COLLECTIONS.properties, { where: [['slug', '==', idOrSlug]], limit: 1 }))[0] ?? null;
  if (!p || !hasPublicPage(p.status)) return null;
  const [agent, agency, location, similarRaw] = await Promise.all([
    ctx.store.get<Agent>(COLLECTIONS.agents, p.agentId),
    p.agencyId ? ctx.store.get<Agency>(COLLECTIONS.agencies, p.agencyId) : Promise.resolve(null),
    getLocation(ctx, p.locationId),
    ctx.store.query<Property>(COLLECTIONS.properties, { where: [['status', '==', 'AVAILABLE'], ['listingType', '==', p.listingType], ['locationPath', 'array-contains', p.locationPath[p.locationPath.length - 1]]], orderBy: [['publishedAt', 'desc']], limit: 7 }),
  ]);
  return {
    property: toPublicProperty(p),
    agent: agent ? toPublicAgent(agent, p.status === 'AVAILABLE') : null,
    agency: agency && agency.status === 'ACTIVE' ? toPublicAgency(agency) : null,
    location,
    similar: similarRaw.filter((s) => s.id !== p!.id).slice(0, 6).map(toPublicProperty),
  };
}

export async function listAgentProperties(ctx: ServiceContext, actor: Actor, scope: 'own' | 'agency') {
  if (scope === 'agency') {
    requirePermission(actor, 'property:update:agency');
    if (!actor.agencyId) return [];
    return ctx.store.query<Property>(COLLECTIONS.properties, { where: [['agencyId', '==', actor.agencyId]], orderBy: [['updatedAt', 'desc']], limit: 500 });
  }
  if (!actor.agentId) return [];
  return ctx.store.query<Property>(COLLECTIONS.properties, { where: [['agentId', '==', actor.agentId]], orderBy: [['updatedAt', 'desc']], limit: 500 });
}

export async function getPropertyForEditor(ctx: ServiceContext, actor: Actor, id: string) {
  const p = await ctx.store.get<Property>(COLLECTIONS.properties, id);
  if (!p) throw new DomainError('NOT_FOUND', 'Property not found');
  if (!canEditProperty(actor, p) && !hasPermission(actor, 'property:moderate')) throw new DomainError('FORBIDDEN', 'Not allowed');
  const history = await ctx.store.query<PropertyStatusHistory>(COLLECTIONS.propertyStatusHistory, { where: [['propertyId', '==', id]], orderBy: [['at', 'desc']], limit: 50 });
  return { property: p, history };
}

export async function moderationQueue(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'property:moderate');
  return ctx.store.query<Property>(COLLECTIONS.properties, { where: [['status', '==', 'PENDING_REVIEW']], orderBy: [['updatedAt', 'asc']], limit: 100 });
}
