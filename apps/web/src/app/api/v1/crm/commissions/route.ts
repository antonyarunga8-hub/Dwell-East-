import { commissionCreateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { createCommission, listCommissions } from '@/server/services/performance';

export const GET = handle(async ({ ctx, actor }) => listCommissions(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => createCommission(ctx, requireActor(actor), await parseBody(req, commissionCreateSchema)));
