import { commissionActionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { actOnCommission } from '@/server/services/performance';

export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => actOnCommission(ctx, requireActor(actor), params.id, await parseBody(req, commissionActionSchema)));
