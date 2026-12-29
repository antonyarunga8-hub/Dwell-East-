import { postActionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { actOnPost } from '@/server/services/marketing';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => actOnPost(ctx, requireActor(actor), params.id, await parseBody(req, postActionSchema)));
