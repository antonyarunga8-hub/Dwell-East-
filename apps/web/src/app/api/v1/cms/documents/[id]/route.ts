import { cmsRevisionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { getForEditor, saveDraft } from '@/server/services/cms';
export const GET = handle<{ id: string }>(async ({ ctx, actor, params }) => getForEditor(ctx, requireActor(actor), params.id));
export const PUT = handle<{ id: string }>(async ({ req, ctx, actor, params }) => saveDraft(ctx, requireActor(actor), params.id, await parseBody(req, cmsRevisionSchema)));
