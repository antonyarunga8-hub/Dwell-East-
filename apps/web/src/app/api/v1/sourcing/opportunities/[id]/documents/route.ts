import { DomainError, SOURCING_DOCUMENT_KINDS } from '@dwell-east/domain';
import { z } from '@dwell-east/validation';
import { handle, requireActor } from '@/server/http';
import { addSourcingDocument } from '@/server/services/sourcing';

const MAX = 10 * 1024 * 1024;
/** Multipart upload: file, kind. Stored privately; see the document route for reads. */
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => {
  const a = requireActor(actor);
  const len = Number(req.headers.get('content-length'));
  if (!Number.isFinite(len) || len <= 0 || len > MAX + 64 * 1024) throw new DomainError('VALIDATION_FAILED', 'Files must be under 10 MB');
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!form || !(file instanceof File)) throw new DomainError('VALIDATION_FAILED', 'Choose a file to upload');
  return addSourcingDocument(ctx, a, params.id, { bytes: new Uint8Array(await file.arrayBuffer()), kind: z.enum(SOURCING_DOCUMENT_KINDS).parse(form.get('kind')), name: file.name });
}, { rateLimit: { limit: 60, windowMs: 10 * 60_000 } });
