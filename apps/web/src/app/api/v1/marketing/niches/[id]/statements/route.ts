import { nicheStatementSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { saveStatement } from '@/server/services/marketing-niches';

export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => saveStatement(ctx, requireActor(actor), params.id, await parseBody(req, nicheStatementSchema)));
