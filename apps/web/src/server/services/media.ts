import { DomainError, type Actor, type MediaAsset } from '@dwell-east/domain';
import { hasPermission, requirePermission } from '@dwell-east/permissions';
import { newId } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';
import { audit, auditEntry } from './audit';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MIN_DIMENSION = 400;

type Kind = 'image/jpeg' | 'image/png' | 'image/webp';

/** Identify the image by its magic bytes (the declared Content-Type is never trusted). */
export function sniffImage(b: Uint8Array): Kind | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return 'image/png';
  if (b.length >= 12 && String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}

/** Read pixel dimensions from the image header without decoding. */
export function imageDimensions(b: Uint8Array, kind: Kind): { width: number; height: number } | null {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  try {
    if (kind === 'image/png') return { width: dv.getUint32(16), height: dv.getUint32(20) };
    if (kind === 'image/webp') {
      const chunk = String.fromCharCode(...b.slice(12, 16));
      if (chunk === 'VP8 ') return { width: dv.getUint16(26, true) & 0x3fff, height: dv.getUint16(28, true) & 0x3fff };
      if (chunk === 'VP8L') {
        const bits = dv.getUint32(21, true);
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      }
      if (chunk === 'VP8X') {
        const w = 1 + (b[24]! | (b[25]! << 8) | (b[26]! << 16));
        const h = 1 + (b[27]! | (b[28]! << 8) | (b[29]! << 16));
        return { width: w, height: h };
      }
      return null;
    }
    // JPEG: walk segments until a SOFn marker.
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1]!;
      const len = dv.getUint16(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: dv.getUint16(i + 5), width: dv.getUint16(i + 7) };
      }
      i += 2 + len;
    }
  } catch {
    return null;
  }
  return null;
}

const EXT: Record<Kind, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/**
 * Upload an image for a property listing or CMS content. Server-side checks: permission, size, real image type,
 * minimum dimensions, explicit rights attestation (no AI imagery presented as real inventory).
 */
export async function uploadImage(
  ctx: ServiceContext,
  actor: Actor,
  input: { bytes: Uint8Array; purpose: 'property' | 'cms'; alt: string; credit?: string | null; rightsAttested: boolean },
): Promise<MediaAsset> {
  if (input.purpose === 'property') {
    if (!hasPermission(actor, 'property:create') && !hasPermission(actor, 'property:update:any')) throw new DomainError('FORBIDDEN', 'Only agents can upload listing photos');
  } else requirePermission(actor, 'cms:media');
  if (!ctx.blobs) throw new DomainError('INTEGRATION_UNAVAILABLE', 'File storage is not configured (FIREBASE_STORAGE_BUCKET)');
  if (!input.rightsAttested) throw new DomainError('VALIDATION_FAILED', 'You must confirm you hold the rights to this image', { rightsAttested: 'Required' });
  if (input.alt.trim().length < 3) throw new DomainError('VALIDATION_FAILED', 'Describe the image for accessibility', { alt: 'At least 3 characters' });
  if (input.bytes.byteLength === 0 || input.bytes.byteLength > MAX_UPLOAD_BYTES) throw new DomainError('VALIDATION_FAILED', 'Images must be under 10 MB', { file: 'Too large' });
  const kind = sniffImage(input.bytes);
  if (!kind) throw new DomainError('VALIDATION_FAILED', 'Upload a JPEG, PNG or WebP image', { file: 'Unsupported file type' });
  const dims = imageDimensions(input.bytes, kind);
  if (!dims) throw new DomainError('VALIDATION_FAILED', 'The image could not be read', { file: 'Corrupt image' });
  if (Math.min(dims.width, dims.height) < MIN_DIMENSION) throw new DomainError('VALIDATION_FAILED', `Images must be at least ${MIN_DIMENSION}px on the short side`, { file: 'Too small' });

  const id = newId('med');
  const storagePath = `${input.purpose === 'property' ? 'property-media' : 'cms-media'}/${actor.uid}/${id}.${EXT[kind]}`;
  const { url } = await ctx.blobs.put(storagePath, input.bytes, kind);
  const asset: MediaAsset = {
    id, url, storagePath, mimeType: kind, width: dims.width, height: dims.height, alt: input.alt.trim(), credit: input.credit ?? null,
    rightsAttested: true, uploadedBy: actor.uid, createdAt: ctx.now().toISOString(),
  };
  await ctx.store.create(COLLECTIONS.mediaAssets, id, asset);
  await audit(ctx, auditEntry(ctx, actor, 'media.uploaded', { kind: 'media', id }, { after: { purpose: input.purpose, storagePath, bytes: input.bytes.byteLength } }));
  return asset;
}

export async function listMedia(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'cms:media');
  return ctx.store.query<MediaAsset>(COLLECTIONS.mediaAssets, { orderBy: [['createdAt', 'desc']], limit: 200 });
}
