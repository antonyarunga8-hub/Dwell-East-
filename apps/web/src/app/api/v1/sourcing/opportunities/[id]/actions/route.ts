import { sourcingActionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { actOnOpportunity } from '@/server/services/sourcing';

export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => actOnOpportunity(ctx, requireActor(actor), params.id, await parseBody(req, sourcingActionSchema)));
