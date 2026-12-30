import { postRepeatSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { repeatPost } from '@/server/services/marketing';

export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => repeatPost(ctx, requireActor(actor), params.id, await parseBody(req, postRepeatSchema)));
