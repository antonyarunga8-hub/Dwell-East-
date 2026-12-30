import {
  DomainError, NICHE_IDS, QUALIFIED_STAGES, nicheConfidence, nicheDefinition, nicheFits, nicheGaps, startingStatements,
  type Actor, type Furnishing, type Lead, type ListingType, type NicheEvidence, type NicheId, type NicheRecord, type NicheStatement, type Property, type PropertyType, type SavedSearch,
} from '@dwell-east/domain';
import { requirePermission } from '@dwell-east/permissions';
import { newId } from '@dwell-east/utilities';
import type { nicheEvidenceSchema, nicheStatementSchema, nicheUpdateSchema, z } from '@dwell-east/validation';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Tx } from '../store/types';
import { auditEntry, auditTx } from './audit';

const DAYS = 90;
const LIMIT = 5000;
const asNiche = (id: string): NicheId => { const n = NICHE_IDS.find((x) => x === id); if (!n) throw new DomainError('NOT_FOUND', 'Niche not found'); return n; };
const blank = (id: NicheId, at: string): NicheRecord => ({ id, status: 'UNRESEARCHED', priority: null, statements: startingStatements(id, at), researchedAt: at, verifiedAt: null, updatedBy: 'system', updatedAt: at });

export interface NicheFigures { leads: number; qualified: number; converted: number; listings: number; searches: number }
/** Counts from our own records for the last 90 days. No names, contact details or single customers leave this function. */
async function figures(ctx: ServiceContext): Promise<Record<NicheId, NicheFigures>> {
  const since = new Date(ctx.now().getTime() - DAYS * 86400_000).toISOString();
  const [leads, listings, searches] = await Promise.all([
    ctx.store.query<Lead>(COLLECTIONS.leads, { where: [['createdAt', '>=', since]], orderBy: [['createdAt', 'desc']], limit: LIMIT }),
    ctx.store.query<Property>(COLLECTIONS.properties, { where: [['status', '==', 'AVAILABLE']], limit: LIMIT }),
    ctx.store.query<SavedSearch>(COLLECTIONS.savedSearches, { where: [['createdAt', '>=', since]], orderBy: [['createdAt', 'desc']], limit: LIMIT }),
  ]);
  return Object.fromEntries(NICHE_IDS.map((id) => {
    const mine = leads.filter((l) => l.niche === id);
    return [id, {
      leads: mine.length, qualified: mine.filter((l) => (l.reachedStages ?? [l.stage]).some((s) => QUALIFIED_STAGES.includes(s))).length, converted: mine.filter((l) => l.stage === 'CONVERTED').length,
      listings: listings.filter((p) => nicheFits(id, p)).length, searches: searches.filter((s) => searchFits(id, s.query)).length,
    }];
  })) as Record<NicheId, NicheFigures>;
}
/** A saved search counts only when it says enough to tell: at least the kind of listing and the kind of home. */
function searchFits(id: NicheId, q: Record<string, unknown>) {
  if (typeof q.listingType !== 'string' || typeof q.propertyType !== 'string') return false;
  return nicheFits(id, { listingType: q.listingType as ListingType, propertyType: q.propertyType as PropertyType, bedrooms: Number(q.bedroomsMin ?? q.bedrooms ?? nicheDefinition(id).match?.minBeds ?? 0), furnishing: q.furnishing as Furnishing | undefined });
}

export async function listNiches(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'marketing:work');
  const [records, evidence, own] = await Promise.all([ctx.store.query<NicheRecord>(COLLECTIONS.marketingNiches, { limit: 100 }), ctx.store.query<NicheEvidence>(COLLECTIONS.nicheEvidence, { orderBy: [['at', 'desc']], limit: 2000 }), figures(ctx)]);
  const now = ctx.now();
  return NICHE_IDS.map((id) => {
    const r = records.find((x) => x.id === id) ?? blank(id, now.toISOString());
    const e = evidence.filter((x) => x.nicheId === id);
    const d = nicheDefinition(id);
    return { id, name: d.name, group: d.group, audience: d.audience, status: r.status, priority: r.priority, evidence: e.length, lastEvidenceAt: e[0]?.at ?? null, confidence: nicheConfidence(e, now), gaps: nicheGaps(r.statements).length, figures: own[id] };
  });
}

export async function nicheDetail(ctx: ServiceContext, key: string) {
  const id = asNiche(key);
  const [record, evidence, own] = await Promise.all([ctx.store.get<NicheRecord>(COLLECTIONS.marketingNiches, id), ctx.store.query<NicheEvidence>(COLLECTIONS.nicheEvidence, { where: [['nicheId', '==', id]], orderBy: [['at', 'desc']], limit: 200 }), figures(ctx)]);
  const r = record ?? blank(id, ctx.now().toISOString());
  const d = nicheDefinition(id);
  return { ...r, researched: !!record, name: d.name, group: d.group, audience: d.audience, channels: d.channels, evidence, confidence: nicheConfidence(evidence, ctx.now()), gaps: nicheGaps(r.statements), figures: own[id], figureDays: DAYS };
}
export async function getNiche(ctx: ServiceContext, actor: Actor, id: string) {
  requirePermission(actor, 'marketing:work');
  return nicheDetail(ctx, id);
}

async function change(ctx: ServiceContext, actor: Actor, key: string, action: string, fn: (r: NicheRecord, tx: Tx, now: string) => Promise<{ next: Partial<NicheRecord>; note: unknown; evidence?: NicheEvidence }>) {
  const id = asNiche(key);
  await ctx.store.transaction(async (tx) => {
    const now = ctx.now().toISOString();
    const r = (await tx.get<NicheRecord>(COLLECTIONS.marketingNiches, id)) ?? blank(id, now);
    const { next, note, evidence } = await fn(r, tx, now);
    if (evidence) tx.create(COLLECTIONS.nicheEvidence, evidence.id, evidence);
    tx.set<NicheRecord>(COLLECTIONS.marketingNiches, id, { ...r, ...next, updatedBy: actor.uid, updatedAt: now });
    auditTx(tx, auditEntry(ctx, actor, action, { kind: 'marketing_niche', id }, { after: note }));
  });
  return nicheDetail(ctx, id);
}

/** Choosing which audiences we go after is a manager’s decision. */
export async function updateNiche(ctx: ServiceContext, actor: Actor, id: string, input: z.infer<typeof nicheUpdateSchema>) {
  requirePermission(actor, 'marketing:approve');
  return change(ctx, actor, id, 'niche.updated', async () => ({ next: input, note: input }));
}

export async function saveStatement(ctx: ServiceContext, actor: Actor, id: string, input: z.infer<typeof nicheStatementSchema>) {
  requirePermission(actor, 'marketing:work');
  return change(ctx, actor, id, 'niche.statement_saved', async (r, tx, now) => {
    const cited: NicheEvidence[] = [];
    for (const id of input.evidenceIds) {
      const e = await tx.get<NicheEvidence>(COLLECTIONS.nicheEvidence, id);
      if (e?.nicheId !== r.id) throw new DomainError('VALIDATION_FAILED', 'Choose evidence recorded for this niche', { evidenceIds: 'Not found' });
      cited.push(e);
    }
    if (input.kind === 'VERIFIED_FACT' && !cited.some((e) => e.quality !== 'WEAK')) throw new DomainError('VALIDATION_FAILED', 'Weak evidence alone cannot verify a fact. Add a fair or strong source', { evidenceIds: 'Choose a fair or strong source' });
    if (input.id && !r.statements.some((s) => s.id === input.id)) throw new DomainError('NOT_FOUND', 'Statement not found');
    if (!input.id && r.statements.length >= 200) throw new DomainError('VALIDATION_FAILED', 'Remove a statement before adding another');
    const s: NicheStatement = { ...input, id: input.id ?? newId('nst'), byUid: actor.uid, at: now };
    const statements = input.id ? r.statements.map((x) => (x.id === s.id ? s : x)) : [...r.statements, s];
    return { next: { statements, researchedAt: now, verifiedAt: s.kind === 'VERIFIED_FACT' ? now : r.verifiedAt }, note: s };
  });
}
export async function removeStatement(ctx: ServiceContext, actor: Actor, id: string, statementId: string) {
  requirePermission(actor, 'marketing:work');
  return change(ctx, actor, id, 'niche.statement_removed', async (r) => {
    const gone = r.statements.find((s) => s.id === statementId);
    if (!gone) throw new DomainError('NOT_FOUND', 'Statement not found');
    return { next: { statements: r.statements.filter((s) => s !== gone) }, note: gone };
  });
}

/** `moves`: whether this evidence is enough to call the niche emerging. Finding none of our own records is not. */
const withEvidence = (r: NicheRecord, evidence: NicheEvidence, now: string, moves = true) => ({ next: { researchedAt: now, status: moves && r.status === 'UNRESEARCHED' ? ('EMERGING' as const) : r.status }, note: evidence, evidence });
export async function addEvidence(ctx: ServiceContext, actor: Actor, id: string, input: z.infer<typeof nicheEvidenceSchema>) {
  requirePermission(actor, 'marketing:work');
  if (input.observedOn > ctx.now().toISOString().slice(0, 10)) throw new DomainError('VALIDATION_FAILED', 'The date cannot be in the future', { observedOn: 'Choose an earlier date' });
  return change(ctx, actor, id, 'niche.evidence_added', async (r, _tx, now) => withEvidence(r, { id: newId('nev'), nicheId: r.id, ...input, recordedBy: actor.uid, at: now }, now));
}
/** Save today’s own figures as evidence. The server counts them, so nobody can type a better number. Once a day. */
export async function addOwnEvidence(ctx: ServiceContext, actor: Actor, key: string) {
  requirePermission(actor, 'marketing:work');
  const id = asNiche(key);
  const f = (await figures(ctx))[id];
  const day = ctx.now().toISOString().slice(0, 10);
  return change(ctx, actor, id, 'niche.evidence_added', async (r, tx, now) => {
    const evidenceId = `nev_own_${id}_${day}`;
    if (await tx.get(COLLECTIONS.nicheEvidence, evidenceId)) throw new DomainError('CONFLICT', 'Today’s figures are already saved');
    return withEvidence(r, {
      id: evidenceId, nicheId: id, source: 'OWN_RECORDS', title: `Dwell East records, last ${DAYS} days`, url: null, observedOn: day, recordedBy: actor.uid, at: now,
      finding: `${f.leads} leads classified in this niche, ${f.qualified} qualified and ${f.converted} converted. ${f.listings} live listings and ${f.searches} saved searches suit it.`,
      quality: f.leads >= 30 ? 'STRONG' : f.leads >= 10 ? 'FAIR' : 'WEAK',
    }, now, f.leads + f.listings + f.searches > 0);
  });
}
