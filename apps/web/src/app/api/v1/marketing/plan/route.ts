import { planLoadSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { getPlan, loadPlanMonth } from '@/server/services/marketing-plan';

export const GET = handle(async ({ ctx, actor }) => getPlan(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => loadPlanMonth(ctx, requireActor(actor), await parseBody(req, planLoadSchema)));
