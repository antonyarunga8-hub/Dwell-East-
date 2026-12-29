import { postInputSchema, z } from '@dwell-east/validation';
import { handle, parseBody, parseQuery, requireActor } from '@/server/http';
import { listPosts, savePost } from '@/server/services/marketing';

const q = z.object({ from: z.iso.datetime({ offset: true }), to: z.iso.datetime({ offset: true }) });
export const GET = handle(async ({ req, ctx, actor }) => listPosts(ctx, requireActor(actor), parseQuery(req, q)));
export const POST = handle(async ({ req, ctx, actor }) => savePost(ctx, requireActor(actor), await parseBody(req, postInputSchema)));
