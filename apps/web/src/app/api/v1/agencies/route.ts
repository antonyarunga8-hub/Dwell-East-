import { agencyApplicationSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { applyForAgency } from '@/server/services/agencies';
export const POST = handle(async ({ req, ctx, actor }) => applyForAgency(ctx, requireActor(actor), await parseBody(req, agencyApplicationSchema)));
