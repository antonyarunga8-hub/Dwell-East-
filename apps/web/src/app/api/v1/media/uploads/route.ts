import { DomainError } from '@dwell-east/domain';
import { handle, requireActor } from '@/server/http';
import { listMedia, MAX_UPLOAD_BYTES, uploadImage } from '@/server/services/media';

/** Multipart upload: file, alt, purpose (property|cms), rightsAttested=true, optional credit. */
export const POST = handle(async ({ req, ctx, actor }) => {
  const a = requireActor(actor);
  // Require a declared length so oversized/chunked bodies are refused before being buffered.
  const len = Number(req.headers.get('content-length'));
  if (!Number.isFinite(len) || len <= 0) throw new DomainError('VALIDATION_FAILED', 'Upload size is required');
  if (len > MAX_UPLOAD_BYTES + 64 * 1024) throw new DomainError('VALIDATION_FAILED', 'Images must be under 10 MB');
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!form || !(file instanceof Blob)) throw new DomainError('VALIDATION_FAILED', 'Choose an image to upload', { file: 'Required' });
  if (file.size > MAX_UPLOAD_BYTES) throw new DomainError('VALIDATION_FAILED', 'Images must be under 10 MB');
  const purpose = form.get('purpose') === 'cms' ? 'cms' : 'property';
  return uploadImage(ctx, a, {
    bytes: new Uint8Array(await file.arrayBuffer()),
    purpose,
    alt: String(form.get('alt') ?? ''),
    credit: form.get('credit') ? String(form.get('credit')).slice(0, 120) : null,
    rightsAttested: form.get('rightsAttested') === 'true',
  });
}, { rateLimit: { limit: 60, windowMs: 10 * 60_000 } });

export const GET = handle(async ({ ctx, actor }) => listMedia(ctx, requireActor(actor)));
