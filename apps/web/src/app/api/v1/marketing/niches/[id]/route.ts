import { nicheUpdateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { getNiche, updateNiche } from '@/server/services/marketing-niches';

export const GET = handle<{ id: string }>(async ({ ctx, actor, params }) => getNiche(ctx, requireActor(actor), params.id));
export const PUT = handle<{ id: string }>(async ({ req, ctx, actor, params }) => updateNiche(ctx, requireActor(actor), params.id, await parseBody(req, nicheUpdateSchema)));
