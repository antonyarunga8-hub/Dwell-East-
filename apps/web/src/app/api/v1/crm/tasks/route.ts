import { taskInputSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { createTask, listTasks } from '@/server/services/crm';
export const GET = handle(async ({ req, ctx, actor }) => listTasks(ctx, requireActor(actor), { scope: req.nextUrl.searchParams.get('scope') === 'agency' ? 'agency' : 'mine' }));
export const POST = handle(async ({ req, ctx, actor }) => createTask(ctx, requireActor(actor), await parseBody(req, taskInputSchema)));
