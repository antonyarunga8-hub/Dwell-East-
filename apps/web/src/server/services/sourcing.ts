import {
  DomainError, SOURCING_CHECK_LABELS, SOURCING_TRANSITIONS, approvalBlockers, assertTransition, emptySourcingChecks, sourcingDedupKeys, OPEN_SOURCING_STAGES,
  type Actor, type Agent, type DomainEvent, type Property, type SourcingActivity, type SourcingDocument, type SourcingDocumentKind, type SourcingOpportunity,
  type SourcingStage, type UserProfile,
} from '@dwell-east/domain';
import { canWorkOpportunity, hasPermission, requirePermission, ROLE_PERMISSIONS } from '@dwell-east/permissions';
import { opportunityInputSchema, ownerEnquirySchema, sourcingActionSchema, propertyInputSchema, type z } from '@dwell-east/validation';
import { fromMinorUnits, newId, toMinorUnits } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Tx, type Where } from '../store/types';
import { audit, auditEntry, auditTx } from './audit';
import { dispatchEvents, makeEvent, recordEventTx } from './events';
import { buildDraft, createDraftTx, getLocation } from './properties';
import { resolveCampaign } from './attribution';
import { sniffImage } from './media';

const C = COLLECTIONS.sourcingOpportunities;
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

function act(ctx: ServiceContext, opportunityId: string, type: SourcingActivity['type'], summary: string, actorUid: string, body: string | null = null, offerMinor: number | null = null): SourcingActivity {
  return { id: newId('sac'), opportunityId, type, summary, body, offerMinor, actorUid, at: ctx.now().toISOString() };
}
const logTx = (tx: Tx, a: SourcingActivity) => tx.create(COLLECTIONS.sourcingActivities, a.id, a);

/** Flag (never silently merge) records that look like the same home or the same owner contact. */
async function findDuplicates(ctx: ServiceContext, o: Pick<SourcingOpportunity, 'id' | 'dedupKeys' | 'locationId' | 'estate' | 'bedrooms' | 'propertyType'>): Promise<SourcingOpportunity['possibleDuplicates']> {
  const out: SourcingOpportunity['possibleDuplicates'] = [];
  if (o.dedupKeys.length) {
    const same = await ctx.store.query<SourcingOpportunity>(C, { where: [['dedupKeys', 'array-contains-any', o.dedupKeys]], limit: 20 });
    for (const s of same) {
      if (s.id === o.id || s.stage === 'REJECTED') continue;
      const home = s.dedupKeys.some((k) => k.startsWith('home:') && o.dedupKeys.includes(k));
      out.push({ kind: 'opportunity', id: s.id, reason: home ? 'Same home details' : 'Same owner contact' });
    }
  }
  const homeKey = o.dedupKeys.find((k) => k.startsWith('home:'));
  if (homeKey) {
    const listings = await ctx.store.query<Property>(COLLECTIONS.properties, { where: [['locationId', '==', o.locationId]], limit: 500 });
    for (const p of listings) {
      if (p.status === 'ARCHIVED' || p.status === 'REJECTED' || !p.estate) continue;
      const estatePart = (k: string | undefined) => k?.split(':').slice(0, 3).join(':');
      const [k] = sourcingDedupKeys({ locationId: p.locationId, estate: p.estate, bedrooms: p.bedrooms, propertyType: p.propertyType });
      if (estatePart(k) === estatePart(homeKey) && p.bedrooms === o.bedrooms && p.propertyType === o.propertyType) out.push({ kind: 'property', id: p.id, reason: `Similar to listing ${p.reference}` });
    }
  }
  return out.slice(0, 20);
}

type HomeInput = Pick<z.infer<typeof ownerEnquirySchema>, 'listingType' | 'propertyType' | 'locationId' | 'estate' | 'unit' | 'bedrooms' | 'bathrooms' | 'askingPrice'>;

async function build(ctx: ServiceContext, home: HomeInput, rest: Pick<SourcingOpportunity, 'channel' | 'contact' | 'referrer' | 'notes' | 'sourcedBy' | 'assigneeUid' | 'campaign' | 'campaignId'>): Promise<SourcingOpportunity> {
  const location = await getLocation(ctx, home.locationId);
  if (!location) throw new DomainError('VALIDATION_FAILED', 'Choose a location from the list');
  const now = ctx.now().toISOString();
  const base = {
    id: newId('src'), stage: 'NEW' as const, stageEnteredAt: now, ...rest, listingType: home.listingType, propertyType: home.propertyType, locationId: location.id, locationLabel: location.name,
    estate: home.estate, unit: home.unit, bedrooms: home.bedrooms, bathrooms: home.bathrooms, askingPriceMinor: home.askingPrice == null ? null : toMinorUnits(home.askingPrice),
    dedupKeys: sourcingDedupKeys({ phone: rest.contact.phone, email: rest.contact.email, locationId: location.id, estate: home.estate, unit: home.unit, bedrooms: home.bedrooms, propertyType: home.propertyType }),
    duplicateResolution: null, checks: emptySourcingChecks(), documents: [], terms: null, nextFollowUpAt: null, followUpNote: null, followUpNotifiedAt: null, lostReason: null, decisionNote: null,
    submittedBy: null, verifiedBy: [], decidedBy: null, convertedBy: null, propertyId: null, createdAt: now, updatedAt: now,
  };
  return { ...base, possibleDuplicates: await findDuplicates(ctx, base) };
}

/** Public "list your property" form. Creates an unassigned opportunity; it never creates a listing. */
export async function submitOwnerEnquiry(ctx: ServiceContext, actor: Actor | null, input: z.infer<typeof ownerEnquirySchema>) {
  const campaign = await resolveCampaign(ctx, input.attribution);
  const o = await build(ctx, input, {
    channel: 'OWNER_WEBSITE', contact: { name: input.name, phone: input.phone, email: input.email ?? null, role: input.role, consentToContact: input.consentToContact }, referrer: null,
    notes: input.notes || null, sourcedBy: actor?.uid ?? 'website', assigneeUid: null, campaign: input.attribution?.utmCampaign ?? null, campaignId: campaign?.id ?? null,
  });
  const ev = makeEvent(ctx, 'sourcing.received', actor?.uid ?? 'anonymous', { kind: 'sourcing', id: o.id }, { opportunityId: o.id, location: o.locationLabel });
  await ctx.store.transaction(async (tx) => {
    tx.create(C, o.id, o);
    logTx(tx, act(ctx, o.id, 'NOTE', 'Owner submitted the website form', actor?.uid ?? 'anonymous', o.notes));
    recordEventTx(tx, ev);
  });
  await dispatchEvents(ctx, [ev]);
  return { reference: o.id };
}

export async function createOpportunity(ctx: ServiceContext, actor: Actor, input: z.infer<typeof opportunityInputSchema>) {
  requirePermission(actor, 'sourcing:work');
  if (input.referrer?.agentId && !(await ctx.store.get<Agent>(COLLECTIONS.agents, input.referrer.agentId))) throw new DomainError('VALIDATION_FAILED', 'Referring agent not found');
  const o = await build(ctx, input, { channel: input.channel, contact: input.contact, referrer: input.referrer, notes: input.notes || null, sourcedBy: actor.uid, assigneeUid: actor.uid, campaign: null, campaignId: null });
  await ctx.store.transaction(async (tx) => {
    tx.create(C, o.id, o);
    logTx(tx, act(ctx, o.id, 'NOTE', 'Opportunity recorded', actor.uid, o.notes));
    auditTx(tx, auditEntry(ctx, actor, 'sourcing.created', { kind: 'sourcing', id: o.id }, { after: { channel: o.channel, locationId: o.locationId } }));
  });
  return o;
}

export async function listOpportunities(ctx: ServiceContext, actor: Actor, q: { scope?: 'mine' | 'unassigned' | 'all'; stage?: SourcingStage }) {
  requirePermission(actor, 'sourcing:work');
  const scope = q.scope ?? 'mine';
  if (scope !== 'mine') requirePermission(actor, 'sourcing:read:any');
  const where: Where[] = scope === 'mine' ? [['assigneeUid', '==', actor.uid]] : scope === 'unassigned' ? [['assigneeUid', '==', null]] : [];
  if (q.stage) where.push(['stage', '==', q.stage]);
  return ctx.store.query<SourcingOpportunity>(C, { where, orderBy: [['updatedAt', 'desc']], limit: 300 });
}

async function load(ctx: ServiceContext, actor: Actor, id: string) {
  const o = await ctx.store.get<SourcingOpportunity>(C, id);
  // 404 rather than 403, so an owner's record is not revealed to staff outside the case.
  if (!o || !canWorkOpportunity(actor, o)) throw new DomainError('NOT_FOUND', 'Opportunity not found');
  return o;
}

/** People who may be given an opportunity. */
export async function sourcingTeam(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'sourcing:work');
  const lists = await Promise.all((['SOURCING_OFFICER', 'SOURCING_MANAGER'] as const).map((r) => ctx.store.query<UserProfile>(COLLECTIONS.users, { where: [['roles', 'array-contains', r]], limit: 200 })));
  const byUid = new Map(lists.flat().filter((u) => u.status === 'ACTIVE').map((u) => [u.uid, { uid: u.uid, name: u.displayName }]));
  return [...byUid.values()];
}

export async function getOpportunity(ctx: ServiceContext, actor: Actor, id: string) {
  const opportunity = await load(ctx, actor, id);
  const [activities, agents] = await Promise.all([
    ctx.store.query<SourcingActivity>(COLLECTIONS.sourcingActivities, { where: [['opportunityId', '==', id]], orderBy: [['at', 'desc']], limit: 200 }),
    opportunity.stage === 'APPROVED' && hasPermission(actor, 'sourcing:approve') ? ctx.store.query<Agent>(COLLECTIONS.agents, { where: [['active', '==', true]], limit: 500 }) : Promise.resolve([]),
  ]);
  const uids = [...new Set([opportunity.assigneeUid, opportunity.sourcedBy, opportunity.submittedBy, opportunity.decidedBy, opportunity.convertedBy, ...opportunity.verifiedBy, ...activities.map((a) => a.actorUid)].filter((x): x is string => !!x))];
  const people = Object.fromEntries((await ctx.store.getMany<UserProfile>(COLLECTIONS.users, uids.slice(0, 100))).map((u) => [u.uid, u.displayName]));
  return { opportunity, activities, blockers: approvalBlockers(opportunity), people, agents: agents.map((a) => ({ id: a.id, name: a.displayName, agencyId: a.agencyId })) };
}

type Action = z.infer<typeof sourcingActionSchema>;

export async function actOnOpportunity(ctx: ServiceContext, actor: Actor, id: string, input: Action): Promise<SourcingOpportunity> {
  await load(ctx, actor, id);
  if (input.action === 'CONVERT') return convert(ctx, actor, id, input);
  if (input.action === 'ASSIGN') {
    requirePermission(actor, 'sourcing:assign');
    const target = await ctx.store.get<UserProfile>(COLLECTIONS.users, input.uid);
    if (!target || target.status !== 'ACTIVE' || !target.roles.some((r) => ROLE_PERMISSIONS[r].has('sourcing:work'))) throw new DomainError('VALIDATION_FAILED', 'Choose an active member of the sourcing team');
  }
  const events: DomainEvent[] = [];
  const result = await ctx.store.transaction(async (tx) => {
    const o = (await tx.get<SourcingOpportunity>(C, id))!;
    if (o.stage === 'CONVERTED' && input.action !== 'LOG') throw new DomainError('INVALID_TRANSITION', 'This opportunity is already a listing');
    const now = ctx.now().toISOString();
    let next: SourcingOpportunity = { ...o, updatedAt: now };
    const emit = (type: 'sourcing.assigned' | 'sourcing.submitted' | 'sourcing.decided', data: Record<string, unknown>) => {
      const ev = makeEvent(ctx, type, actor.uid, { kind: 'sourcing', id }, { opportunityId: id, location: o.locationLabel, ...data });
      recordEventTx(tx, ev);
      events.push(ev);
    };
    // Evidence and terms are frozen while someone is deciding on them, and after the decision.
    const frozen = ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'LOST'].includes(o.stage);
    if (frozen && ['CHECK', 'SET_TERMS', 'SET_PRICE', 'RESOLVE_DUPLICATES'].includes(input.action)) throw new DomainError('INVALID_TRANSITION', 'Return this opportunity to the team before changing its evidence or terms');

    switch (input.action) {
      case 'ASSIGN':
        next.assigneeUid = input.uid;
        logTx(tx, act(ctx, id, 'ASSIGNMENT', 'Responsibility assigned', actor.uid));
        if (input.uid !== actor.uid) emit('sourcing.assigned', { uid: input.uid });
        break;
      case 'LOG':
        logTx(tx, act(ctx, id, input.type, input.summary, actor.uid, input.body || null, input.offer ? toMinorUnits(input.offer) : null));
        if (o.stage === 'NEW' && (input.type === 'CALL' || input.type === 'SITE_VISIT')) next = { ...next, stage: 'CONTACTED', stageEnteredAt: now };
        break;
      case 'CHECK':
        if (o.stage !== 'VERIFICATION' && o.stage !== 'NEGOTIATION') throw new DomainError('INVALID_TRANSITION', 'Start verification before recording checks');
        next.checks = { ...o.checks, [input.check]: { status: input.status, note: input.note, reviewerUid: actor.uid, at: now } };
        next.verifiedBy = [...new Set(Object.values(next.checks).filter((c) => c.status === 'PASSED').map((c) => c.reviewerUid!))];
        logTx(tx, act(ctx, id, 'CHECK', `${SOURCING_CHECK_LABELS[input.check]}: ${input.status.toLowerCase()}`, actor.uid, input.note));
        break;
      case 'SET_TERMS':
        if ((input.commissionPercent == null) === (input.commissionFixed == null)) throw new DomainError('VALIDATION_FAILED', 'Enter either a commission percentage or a fixed amount');
        next.terms = { commissionBps: input.commissionPercent == null ? null : Math.round(input.commissionPercent * 100), commissionFixedMinor: input.commissionFixed == null ? null : toMinorUnits(input.commissionFixed), referralFeeMinor: input.referralFee == null ? null : toMinorUnits(input.referralFee), note: input.note || null, recordedBy: actor.uid, at: now };
        logTx(tx, act(ctx, id, 'NEGOTIATION', 'Commission terms recorded', actor.uid, input.note || null));
        break;
      case 'SET_PRICE':
        next.askingPriceMinor = toMinorUnits(input.askingPrice);
        logTx(tx, act(ctx, id, 'NEGOTIATION', 'Asking price updated', actor.uid, null, next.askingPriceMinor));
        break;
      case 'FOLLOW_UP':
        if (input.at && new Date(input.at) <= ctx.now()) throw new DomainError('VALIDATION_FAILED', 'Choose a follow-up time in the future');
        next = { ...next, nextFollowUpAt: input.at ? new Date(input.at).toISOString() : null, followUpNote: input.note || null, followUpNotifiedAt: null };
        logTx(tx, act(ctx, id, 'FOLLOW_UP', input.at ? 'Follow-up scheduled' : 'Follow-up cleared', actor.uid, input.note || null));
        break;
      case 'RESOLVE_DUPLICATES':
        if (!o.possibleDuplicates.length) throw new DomainError('VALIDATION_FAILED', 'No duplicates were flagged');
        next.duplicateResolution = { note: input.note, actorUid: actor.uid, at: now };
        logTx(tx, act(ctx, id, 'CHECK', 'Flagged duplicates reviewed', actor.uid, input.note));
        break;
      case 'MOVE': {
        if (input.to === 'CONVERTED') throw new DomainError('VALIDATION_FAILED', 'Create the listing to convert this opportunity');
        assertTransition('Opportunity', SOURCING_TRANSITIONS, o.stage, input.to);
        if (input.to === 'LOST' && !input.lostReason) throw new DomainError('VALIDATION_FAILED', 'Choose why this was lost');
        if (input.to === 'PENDING_APPROVAL') {
          const blockers = approvalBlockers(o);
          if (blockers.length) throw new DomainError('VALIDATION_FAILED', `Not ready for approval. ${blockers.join('. ')}.`);
          next.submittedBy = actor.uid;
          emit('sourcing.submitted', {});
        }
        if (o.stage === 'PENDING_APPROVAL') {
          requirePermission(actor, 'sourcing:approve');
          // Separation of duties: nobody decides on a property they sourced, verified or submitted.
          if (input.to === 'APPROVED' && [o.sourcedBy, o.submittedBy, ...o.verifiedBy].includes(actor.uid)) throw new DomainError('FORBIDDEN', 'Someone who did not source, verify or submit this property must approve it');
          if (input.to !== 'APPROVED' && !input.note) throw new DomainError('VALIDATION_FAILED', 'Explain the decision');
          next = { ...next, decidedBy: actor.uid, decisionNote: input.note || null };
          const uid = o.assigneeUid ?? o.submittedBy;
          if (uid && input.to !== 'NEGOTIATION') emit('sourcing.decided', { uid, approved: String(input.to === 'APPROVED') });
        }
        // Re-opened work is verified afresh: circumstances change, and old checks must not carry an approval.
        if (o.stage === 'REJECTED' || o.stage === 'LOST') next = { ...next, checks: emptySourcingChecks(), verifiedBy: [], submittedBy: null, decidedBy: null, decisionNote: null };
        next = { ...next, stage: input.to, stageEnteredAt: now, lostReason: input.to === 'LOST' ? input.lostReason! : null };
        if (!OPEN_SOURCING_STAGES.includes(input.to)) next.nextFollowUpAt = null;
        logTx(tx, act(ctx, id, 'STAGE_CHANGE', `Stage: ${o.stage} → ${input.to}`, actor.uid, input.note || null));
      }
    }
    tx.set(C, id, next);
    auditTx(tx, auditEntry(ctx, actor, `sourcing.${input.action.toLowerCase()}`, { kind: 'sourcing', id }, { before: { stage: o.stage, assigneeUid: o.assigneeUid }, after: input }));
    return next;
  });
  await dispatchEvents(ctx, events);
  return result;
}

/** Approved opportunity → DRAFT listing owned by the chosen agent. It still goes through photos, review and moderation. */
async function convert(ctx: ServiceContext, actor: Actor, id: string, input: Extract<Action, { action: 'CONVERT' }>) {
  requirePermission(actor, 'sourcing:approve');
  const agent = await ctx.store.get<Agent>(COLLECTIONS.agents, input.agentId);
  if (!agent?.active) throw new DomainError('VALIDATION_FAILED', 'Choose an active agent');
  const o = (await ctx.store.get<SourcingOpportunity>(C, id))!;
  assertTransition('Opportunity', SOURCING_TRANSITIONS, o.stage, 'CONVERTED');
  const property = await buildDraft(ctx, agent, propertyInputSchema.parse({
    title: input.title, description: input.description, listingType: o.listingType, propertyType: o.propertyType, price: Math.round(fromMinorUnits(o.askingPriceMinor!)), pricePeriod: o.listingType === 'RENT' ? 'MONTH' : 'TOTAL',
    bedrooms: o.bedrooms, bathrooms: o.bathrooms, sizeSqm: input.sizeSqm, furnishing: input.furnishing, amenities: input.amenities, locationId: o.locationId, estate: o.estate, addressLine: o.unit && o.unit.length >= 2 ? o.unit : null,
  }), o.id);
  return ctx.store.transaction(async (tx) => {
    const fresh = (await tx.get<SourcingOpportunity>(C, id))!;
    assertTransition('Opportunity', SOURCING_TRANSITIONS, fresh.stage, 'CONVERTED'); // two people converting at once: one wins
    const now = ctx.now().toISOString();
    const next: SourcingOpportunity = { ...fresh, stage: 'CONVERTED', stageEnteredAt: now, convertedBy: actor.uid, propertyId: property.id, nextFollowUpAt: null, updatedAt: now };
    createDraftTx(tx, ctx, actor, property);
    tx.set(C, id, next);
    logTx(tx, act(ctx, id, 'STAGE_CHANGE', `Listing draft ${property.reference} created for ${agent.displayName}`, actor.uid));
    auditTx(tx, auditEntry(ctx, actor, 'sourcing.converted', { kind: 'sourcing', id }, { after: { propertyId: property.id, agentId: agent.id } }));
    return next;
  });
}

// ---------------- Documents (private) ----------------
function sniffDocument(b: Uint8Array): string | null {
  if (b.length >= 5 && String.fromCharCode(...b.slice(0, 5)) === '%PDF-') return 'application/pdf';
  return sniffImage(b);
}

export async function addSourcingDocument(ctx: ServiceContext, actor: Actor, id: string, input: { bytes: Uint8Array; kind: SourcingDocumentKind; name: string }) {
  const o = await load(ctx, actor, id);
  if (!ctx.blobs) throw new DomainError('INTEGRATION_UNAVAILABLE', 'File storage is not configured (FIREBASE_STORAGE_BUCKET)');
  if (o.documents.length >= 40) throw new DomainError('CONFLICT', 'This opportunity already has 40 files');
  if (!input.bytes.byteLength || input.bytes.byteLength > MAX_DOCUMENT_BYTES) throw new DomainError('VALIDATION_FAILED', 'Files must be under 10 MB');
  const mimeType = sniffDocument(input.bytes);
  if (!mimeType) throw new DomainError('VALIDATION_FAILED', 'Upload a PDF, JPEG, PNG or WebP file');
  const doc: SourcingDocument = { id: newId('doc'), kind: input.kind, name: input.name.replace(/[^\w .()-]/g, '_').slice(0, 120) || 'document', storagePath: '', mimeType, bytes: input.bytes.byteLength, uploadedBy: actor.uid, at: ctx.now().toISOString() };
  doc.storagePath = `sourcing-private/${id}/${doc.id}`;
  await ctx.blobs.putPrivate(doc.storagePath, input.bytes, mimeType);
  await ctx.store.transaction(async (tx) => {
    const fresh = (await tx.get<SourcingOpportunity>(C, id))!;
    tx.update(C, id, { documents: [...fresh.documents, doc], updatedAt: doc.at });
    logTx(tx, act(ctx, id, 'DOCUMENT', `Added ${doc.name}`, actor.uid));
    auditTx(tx, auditEntry(ctx, actor, 'sourcing.document_added', { kind: 'sourcing', id }, { after: { documentId: doc.id, kind: doc.kind } }));
  });
  return doc;
}

/** Every read of an ID or ownership paper is audited. */
export async function readSourcingDocument(ctx: ServiceContext, actor: Actor, id: string, documentId: string) {
  const o = await load(ctx, actor, id);
  const doc = o.documents.find((d) => d.id === documentId);
  const bytes = doc && ctx.blobs ? await ctx.blobs.getPrivate(doc.storagePath) : null;
  if (!doc || !bytes) throw new DomainError('NOT_FOUND', 'File not found');
  await audit(ctx, auditEntry(ctx, actor, 'sourcing.document_viewed', { kind: 'sourcing', id }, { after: { documentId } }));
  return { doc, bytes };
}

export async function sourcingReport(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'sourcing:read:any');
  const all = await ctx.store.query<SourcingOpportunity>(C, { orderBy: [['createdAt', 'desc']], limit: 5000 });
  const tally = (key: (o: SourcingOpportunity) => string) => {
    const m: Record<string, { total: number; converted: number }> = {};
    for (const o of all) { const e = (m[key(o)] ??= { total: 0, converted: 0 }); e.total++; if (o.stage === 'CONVERTED') e.converted++; }
    return m;
  };
  const now = ctx.now().toISOString();
  return { total: all.length, byStage: tally((o) => o.stage), byChannel: tally((o) => o.channel), overdueFollowUps: all.filter((o) => o.nextFollowUpAt && o.nextFollowUpAt < now).length, unassigned: all.filter((o) => !o.assigneeUid && OPEN_SOURCING_STAGES.includes(o.stage)).length };
}

/** Cron: tell the responsible officer when a follow-up falls due (once per scheduled follow-up). */
export async function notifyDueFollowUps(ctx: ServiceContext) {
  const now = ctx.now().toISOString();
  const due = await ctx.store.query<SourcingOpportunity>(C, { where: [['nextFollowUpAt', '<=', now]], orderBy: [['nextFollowUpAt', 'asc']], limit: 300 });
  const events: DomainEvent[] = [];
  for (const d of due) {
    if (d.followUpNotifiedAt || !d.assigneeUid) continue;
    await ctx.store.transaction(async (tx) => {
      const o = await tx.get<SourcingOpportunity>(C, d.id);
      if (!o?.nextFollowUpAt || o.nextFollowUpAt > now || o.followUpNotifiedAt || !o.assigneeUid) return;
      tx.update(C, o.id, { followUpNotifiedAt: now });
      const ev = makeEvent(ctx, 'sourcing.follow_up_due', 'system', { kind: 'sourcing', id: o.id }, { opportunityId: o.id, location: o.locationLabel, uid: o.assigneeUid, note: o.followUpNote ?? '' });
      recordEventTx(tx, ev);
      events.push(ev);
    });
  }
  await dispatchEvents(ctx, events);
  return events.length;
}

