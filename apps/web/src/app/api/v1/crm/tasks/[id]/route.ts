import { taskUpdateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { updateTask } from '@/server/services/crm';
export const PATCH = handle<{ id: string }>(async ({ req, ctx, actor, params }) => updateTask(ctx, requireActor(actor), params.id, await parseBody(req, taskUpdateSchema)));
