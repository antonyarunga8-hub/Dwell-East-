import { marketingCommentSchema } from '@dwell-east/validation';
import { handle, parseBody, parseQuery, requireActor } from '@/server/http';
import { addComment, listComments } from '@/server/services/marketing-department';

export const GET = handle(async ({ req, ctx, actor }) => listComments(ctx, requireActor(actor), parseQuery(req, marketingCommentSchema.pick({ subjectKind: true, subjectId: true }))));
export const POST = handle(async ({ req, ctx, actor }) => addComment(ctx, requireActor(actor), await parseBody(req, marketingCommentSchema)), { rateLimit: { limit: 60, windowMs: 60_000 } });
