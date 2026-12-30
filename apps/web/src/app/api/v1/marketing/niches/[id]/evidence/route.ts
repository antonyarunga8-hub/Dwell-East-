import { nicheEvidenceSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { addEvidence } from '@/server/services/marketing-niches';

export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => addEvidence(ctx, requireActor(actor), params.id, await parseBody(req, nicheEvidenceSchema)));
