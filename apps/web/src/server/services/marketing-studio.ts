import { DEFAULT_BRAND, DomainError, type Actor, type AssetRecord, type BrandProfile, type MediaAsset } from '@dwell-east/domain';
import { hasPermission, requirePermission } from '@dwell-east/permissions';
import type { assetRecordSchema, brandSchema, z } from '@dwell-east/validation';
import type { ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';
import { auditEntry, auditTx } from './audit';

const BRAND_ID = 'marketing_brand';

/** What the website already uses, until a manager changes it. */
export const loadBrand = async (ctx: ServiceContext) => (await ctx.store.get<BrandProfile>(COLLECTIONS.settings, BRAND_ID)) ?? DEFAULT_BRAND;
export async function getBrand(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'marketing:work');
  return loadBrand(ctx);
}

export async function saveBrand(ctx: ServiceContext, actor: Actor, input: z.infer<typeof brandSchema>) {
  requirePermission(actor, 'marketing:approve');
  const logos = await ctx.store.getMany<MediaAsset>(COLLECTIONS.mediaAssets, input.logoAssetIds);
  if (logos.length !== input.logoAssetIds.length || logos.some((l) => l.record?.kind !== 'LOGO' || !l.record.approvedAt)) throw new DomainError('VALIDATION_FAILED', 'Use library images recorded as logos and approved', { logoAssetIds: 'Record and approve the logo in the library first' });
  return ctx.store.transaction(async (tx) => {
    const before = (await tx.get<BrandProfile>(COLLECTIONS.settings, BRAND_ID)) ?? DEFAULT_BRAND;
    const next: BrandProfile = { ...input, version: before.version + 1, updatedBy: actor.uid, updatedAt: ctx.now().toISOString() };
    tx.set(COLLECTIONS.settings, BRAND_ID, next);
    auditTx(tx, auditEntry(ctx, actor, 'marketing.brand_changed', { kind: 'marketing_brand', id: BRAND_ID }, { before, after: next }));
    return next;
  });
}

/** Library images for marketing. Listing photos stay with their listing. */
export async function listAssets(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'marketing:work');
  return (await ctx.store.query<MediaAsset>(COLLECTIONS.mediaAssets, { orderBy: [['createdAt', 'desc']], limit: 300 })).filter((m) => m.storagePath.startsWith('cms-media/'));
}

/** Describe an image: what it is, where it came from and how we may use it. A change withdraws its approval. */
export async function recordAsset(ctx: ServiceContext, actor: Actor, id: string, input: z.infer<typeof assetRecordSchema>) {
  requirePermission(actor, 'marketing:work');
  if (input.campaignId && !(await ctx.store.get(COLLECTIONS.campaigns, input.campaignId))) throw new DomainError('NOT_FOUND', 'Campaign not found');
  return ctx.store.transaction(async (tx) => {
    const m = await tx.get<MediaAsset>(COLLECTIONS.mediaAssets, id);
    if (!m || !m.storagePath.startsWith('cms-media/')) throw new DomainError('NOT_FOUND', 'Image not found');
    const { alt, ...fields } = input;
    const record: AssetRecord = { ...fields, version: (m.record?.version ?? 0) + 1, approvedBy: null, approvedAt: null, updatedBy: actor.uid, updatedAt: ctx.now().toISOString() };
    const next: MediaAsset = { ...m, alt, record };
    tx.set(COLLECTIONS.mediaAssets, id, next);
    auditTx(tx, auditEntry(ctx, actor, 'media.recorded', { kind: 'media', id }, { before: m.record ?? null, after: record }));
    return next;
  });
}

export async function approveAsset(ctx: ServiceContext, actor: Actor, id: string) {
  requirePermission(actor, 'marketing:approve');
  return ctx.store.transaction(async (tx) => {
    const m = await tx.get<MediaAsset>(COLLECTIONS.mediaAssets, id);
    if (!m?.record) throw new DomainError('INVALID_TRANSITION', 'Record the source and usage rights first');
    if (m.record.updatedBy === actor.uid && !hasPermission(actor, 'settings:manage')) throw new DomainError('FORBIDDEN', 'Another manager must approve your work');
    const next: MediaAsset = { ...m, record: { ...m.record, approvedBy: actor.uid, approvedAt: ctx.now().toISOString() } };
    tx.set(COLLECTIONS.mediaAssets, id, next);
    auditTx(tx, auditEntry(ctx, actor, 'media.approved', { kind: 'media', id }, { after: { version: m.record.version } }));
    return next;
  });
}
