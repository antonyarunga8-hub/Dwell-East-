import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  DomainError, CMS_TRANSITIONS, assertTransition, type Actor, type CmsDocument, type CmsRevision, type CmsRedirect, type CmsBlock, type CmsSeo,
  type DomainEvent, type CmsDocumentType,
} from '@dwell-east/domain';
import { hasPermission, requirePermission } from '@dwell-east/permissions';
import { newId } from '@dwell-east/utilities';
import { cacheTags, type ServiceContext } from '../context';
import { COLLECTIONS, type Tx } from '../store/types';
import { auditEntry, auditTx } from './audit';
import { dispatchEvents, makeEvent, recordEventTx } from './events';

/** Public URL for a CMS document type. */
export function cmsPath(doc: Pick<CmsDocument, 'type' | 'slug'>): string {
  switch (doc.type) {
    case 'ARTICLE': return `/guides/${doc.slug}`;
    case 'NEIGHBOURHOOD_GUIDE': return `/neighbourhoods/${doc.slug}`;
    case 'HOMEPAGE': return '/';
    case 'NAVIGATION': case 'FOOTER': case 'BANNER': return '/';
    default: return `/${doc.slug}`;
  }
}

/** Types published at /{slug}. They share one address space, so a slug can be used only once across them. */
export const ROOT_PAGE_TYPES: readonly CmsDocumentType[] = ['PAGE', 'LANDING_PAGE', 'FAQ'];

function invalidate(ctx: ServiceContext, doc: CmsDocument) {
  ctx.revalidate([cacheTags.cms(`${doc.type}:${doc.slug}`), cacheTags.cmsAll, cacheTags.sitemap, ...(doc.type === 'HOMEPAGE' || doc.type === 'NAVIGATION' || doc.type === 'FOOTER' || doc.type === 'BANNER' ? [cacheTags.homepage] : [])]);
}

export async function createDocument(ctx: ServiceContext, actor: Actor, input: { type: CmsDocumentType; slug: string; title: string }) {
  requirePermission(actor, 'cms:edit');
  const now = ctx.now().toISOString();
  const doc: CmsDocument = {
    id: newId('cms'), type: input.type, slug: input.slug, title: input.title, status: 'DRAFT', draftRevisionId: '', publishedRevisionId: null, scheduledFor: null,
    authorUid: actor.uid, reviewerUid: null, publisherUid: null, reviewNote: null, createdAt: now, updatedAt: now, publishedAt: null,
  };
  const rev: CmsRevision = { id: newId('rev'), documentId: doc.id, number: 1, title: input.title, excerpt: null, coverAssetId: null, blocks: [], seo: { title: input.title, description: '' }, authorUid: actor.uid, createdAt: now };
  doc.draftRevisionId = rev.id;
  await ctx.store.transaction(async (tx) => {
    const clash = await tx.query<CmsDocument>(COLLECTIONS.cmsDocuments, { where: [['type', 'in', ROOT_PAGE_TYPES.includes(input.type) ? [...ROOT_PAGE_TYPES] : [input.type]], ['slug', '==', input.slug]], limit: 1 });
    if (clash.length) throw new DomainError('CONFLICT', 'A document with this slug already exists');
    tx.create(COLLECTIONS.cmsDocuments, doc.id, doc);
    tx.create(COLLECTIONS.cmsRevisions, rev.id, rev);
    auditTx(tx, auditEntry(ctx, actor, 'cms.created', { kind: 'cms', id: doc.id }, { after: { type: doc.type, slug: doc.slug } }));
  });
  return { document: doc, revision: rev };
}

/** Saving creates a new immutable revision (full history, comparison and restore). Editing a published doc does not change the live version. */
export async function saveDraft(ctx: ServiceContext, actor: Actor, id: string, input: { title: string; excerpt?: string; coverAssetId?: string; blocks: CmsBlock[]; seo: CmsSeo }) {
  requirePermission(actor, 'cms:edit');
  return ctx.store.transaction(async (tx) => {
    const doc = await tx.get<CmsDocument>(COLLECTIONS.cmsDocuments, id);
    if (!doc) throw new DomainError('NOT_FOUND', 'Document not found');
    if (doc.status === 'IN_REVIEW' || doc.status === 'APPROVED' || doc.status === 'SCHEDULED') throw new DomainError('INVALID_TRANSITION', 'Content in review cannot be edited; ask a reviewer to return it to draft');
    const current = await tx.get<CmsRevision>(COLLECTIONS.cmsRevisions, doc.draftRevisionId);
    const now = ctx.now().toISOString();
    const rev: CmsRevision = { id: newId('rev'), documentId: id, number: (current?.number ?? 0) + 1, title: input.title, excerpt: input.excerpt ?? null, coverAssetId: input.coverAssetId ?? null, blocks: input.blocks, seo: input.seo, authorUid: actor.uid, createdAt: now };
    tx.create(COLLECTIONS.cmsRevisions, rev.id, rev);
    const status = doc.status === 'PUBLISHED' || doc.status === 'ARCHIVED' ? 'DRAFT' : doc.status;
    if (status !== doc.status) assertTransition('Content', CMS_TRANSITIONS, doc.status, status);
    const next: CmsDocument = { ...doc, title: input.title, draftRevisionId: rev.id, status, updatedAt: now };
    tx.set(COLLECTIONS.cmsDocuments, id, next);
    return { document: next, revision: rev };
  });
}

type WorkflowAction =
  | { action: 'SUBMIT_FOR_REVIEW' } | { action: 'APPROVE'; note?: string } | { action: 'REJECT'; note: string } | { action: 'PUBLISH' }
  | { action: 'SCHEDULE'; publishAt: string } | { action: 'UNPUBLISH' } | { action: 'ARCHIVE' } | { action: 'RESTORE_REVISION'; revisionId: string };

function publishTx(tx: Tx, ctx: ServiceContext, doc: CmsDocument, actorUid: string, events: DomainEvent[]): CmsDocument {
  const now = ctx.now().toISOString();
  const ev = makeEvent(ctx, 'cms.published', actorUid, { kind: 'cms', id: doc.id }, { slug: doc.slug, type: doc.type });
  recordEventTx(tx, ev);
  events.push(ev);
  return { ...doc, status: 'PUBLISHED', publishedRevisionId: doc.draftRevisionId, publisherUid: actorUid, publishedAt: now, scheduledFor: null, updatedAt: now };
}

export async function runWorkflow(ctx: ServiceContext, actor: Actor, id: string, input: WorkflowAction) {
  const perm = { SUBMIT_FOR_REVIEW: 'cms:edit', APPROVE: 'cms:review', REJECT: 'cms:review', PUBLISH: 'cms:publish', SCHEDULE: 'cms:publish', UNPUBLISH: 'cms:publish', ARCHIVE: 'cms:publish', RESTORE_REVISION: 'cms:edit' } as const;
  requirePermission(actor, perm[input.action]);
  const events: DomainEvent[] = [];
  const result = await ctx.store.transaction(async (tx) => {
    const doc = await tx.get<CmsDocument>(COLLECTIONS.cmsDocuments, id);
    if (!doc) throw new DomainError('NOT_FOUND', 'Document not found');
    const restoreFrom = input.action === 'RESTORE_REVISION' ? await tx.get<CmsRevision>(COLLECTIONS.cmsRevisions, input.revisionId) : null;
    const current = input.action === 'RESTORE_REVISION' ? await tx.get<CmsRevision>(COLLECTIONS.cmsRevisions, doc.draftRevisionId) : null;
    const now = ctx.now().toISOString();
    let next: CmsDocument;
    switch (input.action) {
      case 'SUBMIT_FOR_REVIEW':
        assertTransition('Content', CMS_TRANSITIONS, doc.status, 'IN_REVIEW');
        next = { ...doc, status: 'IN_REVIEW', reviewNote: null, updatedAt: now };
        break;
      case 'APPROVE':
        assertTransition('Content', CMS_TRANSITIONS, doc.status, 'APPROVED');
        // Separation of duties: authors cannot approve their own content unless super admin.
        if (doc.authorUid === actor.uid && !hasPermission(actor, 'settings:manage')) throw new DomainError('FORBIDDEN', 'Another reviewer must approve your content');
        next = { ...doc, status: 'APPROVED', reviewerUid: actor.uid, reviewNote: input.note ?? null, updatedAt: now };
        break;
      case 'REJECT':
        assertTransition('Content', CMS_TRANSITIONS, doc.status, 'DRAFT');
        next = { ...doc, status: 'DRAFT', reviewerUid: actor.uid, reviewNote: input.note, updatedAt: now };
        break;
      case 'PUBLISH':
        assertTransition('Content', CMS_TRANSITIONS, doc.status, 'PUBLISHED');
        next = publishTx(tx, ctx, doc, actor.uid, events);
        break;
      case 'SCHEDULE':
        assertTransition('Content', CMS_TRANSITIONS, doc.status, 'SCHEDULED');
        if (new Date(input.publishAt) <= ctx.now()) throw new DomainError('VALIDATION_FAILED', 'Schedule a time in the future');
        next = { ...doc, status: 'SCHEDULED', scheduledFor: new Date(input.publishAt).toISOString(), publisherUid: actor.uid, updatedAt: now };
        break;
      case 'UNPUBLISH':
      case 'ARCHIVE': {
        if (input.action === 'UNPUBLISH' && doc.status !== 'PUBLISHED') throw new DomainError('INVALID_TRANSITION', 'Only published content can be unpublished');
        assertTransition('Content', CMS_TRANSITIONS, doc.status, 'ARCHIVED');
        next = { ...doc, status: 'ARCHIVED', publishedRevisionId: null, updatedAt: now };
        const ev = makeEvent(ctx, 'cms.unpublished', actor.uid, { kind: 'cms', id }, { slug: doc.slug, type: doc.type });
        recordEventTx(tx, ev);
        events.push(ev);
        break;
      }
      case 'RESTORE_REVISION': {
        if (!restoreFrom || restoreFrom.documentId !== id) throw new DomainError('NOT_FOUND', 'Revision not found');
        if (doc.status === 'IN_REVIEW' || doc.status === 'APPROVED' || doc.status === 'SCHEDULED') throw new DomainError('INVALID_TRANSITION', 'Return the document to draft before restoring');
        const rev: CmsRevision = { ...restoreFrom, id: newId('rev'), number: (current?.number ?? 0) + 1, authorUid: actor.uid, createdAt: now };
        tx.create(COLLECTIONS.cmsRevisions, rev.id, rev);
        next = { ...doc, status: 'DRAFT', draftRevisionId: rev.id, updatedAt: now };
        break;
      }
    }
    tx.set(COLLECTIONS.cmsDocuments, id, next);
    auditTx(tx, auditEntry(ctx, actor, `cms.${input.action.toLowerCase()}`, { kind: 'cms', id }, { before: { status: doc.status }, after: { status: next.status } }));
    return next;
  });
  invalidate(ctx, result);
  await dispatchEvents(ctx, events);
  return result;
}

/** Cron: publish scheduled documents whose time has come. */
export async function publishScheduled(ctx: ServiceContext) {
  const due = await ctx.store.query<CmsDocument>(COLLECTIONS.cmsDocuments, { where: [['status', '==', 'SCHEDULED'], ['scheduledFor', '<=', ctx.now().toISOString()]], limit: 100 });
  for (const d of due) {
    const events: DomainEvent[] = [];
    const doc = await ctx.store.transaction(async (tx) => {
      const fresh = await tx.get<CmsDocument>(COLLECTIONS.cmsDocuments, d.id);
      if (!fresh || fresh.status !== 'SCHEDULED') return null;
      const next = publishTx(tx, ctx, fresh, fresh.publisherUid ?? 'system', events);
      tx.set(COLLECTIONS.cmsDocuments, d.id, next);
      return next;
    });
    if (doc) invalidate(ctx, doc);
    await dispatchEvents(ctx, events);
  }
  return due.length;
}

/** Public read: only the published revision of a PUBLISHED document. */
export async function getPublished(ctx: ServiceContext, type: CmsDocumentType, slug: string) {
  const [doc] = await ctx.store.query<CmsDocument>(COLLECTIONS.cmsDocuments, { where: [['type', '==', type], ['slug', '==', slug], ['status', '==', 'PUBLISHED']], limit: 1 });
  if (!doc?.publishedRevisionId) return null;
  const revision = await ctx.store.get<CmsRevision>(COLLECTIONS.cmsRevisions, doc.publishedRevisionId);
  return revision ? { document: doc, revision } : null;
}

export async function listPublished(ctx: ServiceContext, type: CmsDocumentType, limit = 20) {
  const docs = await ctx.store.query<CmsDocument>(COLLECTIONS.cmsDocuments, { where: [['type', '==', type], ['status', '==', 'PUBLISHED']], orderBy: [['publishedAt', 'desc']], limit });
  const revs = await ctx.store.getMany<CmsRevision>(COLLECTIONS.cmsRevisions, docs.map((d) => d.publishedRevisionId!).filter(Boolean));
  return docs.map((d) => ({ document: d, revision: revs.find((r) => r.id === d.publishedRevisionId)! })).filter((x) => x.revision);
}

/** Editor/preview read: draft revision. Requires CMS permission. */
export async function getForEditor(ctx: ServiceContext, actor: Actor, id: string) {
  requirePermission(actor, 'cms:edit');
  const document = await ctx.store.get<CmsDocument>(COLLECTIONS.cmsDocuments, id);
  if (!document) throw new DomainError('NOT_FOUND', 'Document not found');
  const revision = (await ctx.store.get<CmsRevision>(COLLECTIONS.cmsRevisions, document.draftRevisionId))!;
  return { document, revision };
}

export async function listDocuments(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'cms:edit');
  return ctx.store.query<CmsDocument>(COLLECTIONS.cmsDocuments, { orderBy: [['updatedAt', 'desc']], limit: 300 });
}

export async function listRevisions(ctx: ServiceContext, actor: Actor, id: string) {
  requirePermission(actor, 'cms:edit');
  return ctx.store.query<CmsRevision>(COLLECTIONS.cmsRevisions, { where: [['documentId', '==', id]], orderBy: [['number', 'desc']], limit: 100 });
}

export async function createRedirect(ctx: ServiceContext, actor: Actor, input: { fromPath: string; toPath: string; permanent: boolean }) {
  requirePermission(actor, 'cms:redirects');
  const id = `rdr_${Buffer.from(input.fromPath).toString('base64url').slice(0, 100)}`;
  const r: CmsRedirect = { id, ...input, createdBy: actor.uid, createdAt: ctx.now().toISOString() };
  await ctx.store.set(COLLECTIONS.cmsRedirects, id, r);
  ctx.revalidate(['redirects']);
  return r;
}

export async function findRedirect(ctx: ServiceContext, path: string) {
  return ctx.store.get<CmsRedirect>(COLLECTIONS.cmsRedirects, `rdr_${Buffer.from(path).toString('base64url').slice(0, 100)}`);
}

export async function listRedirects(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'cms:redirects');
  return ctx.store.query<CmsRedirect>(COLLECTIONS.cmsRedirects, { orderBy: [['createdAt', 'desc']], limit: 500 });
}

export async function deleteRedirect(ctx: ServiceContext, actor: Actor, id: string) {
  requirePermission(actor, 'cms:redirects');
  const r = await ctx.store.get<CmsRedirect>(COLLECTIONS.cmsRedirects, id);
  if (!r) throw new DomainError('NOT_FOUND', 'Redirect not found');
  await ctx.store.transaction(async (tx) => {
    tx.delete(COLLECTIONS.cmsRedirects, id);
    auditTx(tx, auditEntry(ctx, actor, 'cms.redirect_deleted', { kind: 'cms', id }, { before: r }));
  });
  ctx.revalidate(['redirects']);
  return { ok: true };
}

// ---------------- Preview links ----------------
const g = globalThis as unknown as { __dwellPreviewKey?: string };
function previewKey(ctx: ServiceContext): string {
  if (ctx.env.CMS_PREVIEW_SECRET) return ctx.env.CMS_PREVIEW_SECRET;
  if (ctx.env.APP_ENV === 'staging' || ctx.env.APP_ENV === 'production') throw new DomainError('INTEGRATION_UNAVAILABLE', 'CMS_PREVIEW_SECRET is not configured');
  g.__dwellPreviewKey ??= randomBytes(32).toString('hex');
  return g.__dwellPreviewKey;
}
const sign = (key: string, payload: string) => createHmac('sha256', key).update(payload).digest('base64url');

/** A 15-minute signed link that renders the current draft revision (noindex) for reviewers. */
export async function createPreviewToken(ctx: ServiceContext, actor: Actor, id: string) {
  const { document, revision } = await getForEditor(ctx, actor, id);
  const exp = Math.floor(ctx.now().getTime() / 1000) + 15 * 60;
  const payload = `${document.id}.${revision.id}.${exp}`;
  return { url: `/preview/cms/${document.id}?r=${revision.id}&exp=${exp}&sig=${sign(previewKey(ctx), payload)}`, expiresAt: new Date(exp * 1000).toISOString() };
}

export async function getPreview(ctx: ServiceContext, input: { documentId: string; revisionId: string; exp: number; sig: string }) {
  if (!Number.isFinite(input.exp) || input.exp * 1000 < ctx.now().getTime()) return null;
  const expected = Buffer.from(sign(previewKey(ctx), `${input.documentId}.${input.revisionId}.${input.exp}`));
  const given = Buffer.from(input.sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const [document, revision] = await Promise.all([
    ctx.store.get<CmsDocument>(COLLECTIONS.cmsDocuments, input.documentId),
    ctx.store.get<CmsRevision>(COLLECTIONS.cmsRevisions, input.revisionId),
  ]);
  if (!document || !revision || revision.documentId !== document.id) return null;
  return { document, revision };
}
