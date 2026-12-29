import { postInputSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { savePost } from '@/server/services/marketing';
export const PUT = handle<{ id: string }>(async ({ req, ctx, actor, params }) => savePost(ctx, requireActor(actor), await parseBody(req, postInputSchema), params.id));
