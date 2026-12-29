import { supportReplySchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { replyToTicket } from '@/server/services/support';

export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => replyToTicket(ctx, requireActor(actor), params.id, (await parseBody(req, supportReplySchema)).body), { rateLimit: { limit: 30, windowMs: 10 * 60_000 } });
