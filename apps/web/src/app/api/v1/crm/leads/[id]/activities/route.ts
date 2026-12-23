import { activityInputSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { logActivity } from '@/server/services/crm';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => logActivity(ctx, requireActor(actor), params.id, await parseBody(req, activityInputSchema)));
