import { timeOffSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { addTimeOff, listTimeOff } from '@/server/services/availability';

export const GET = handle(async ({ ctx, actor }) => listTimeOff(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => addTimeOff(ctx, requireActor(actor), await parseBody(req, timeOffSchema)));
