import { marketingTaskInputSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { createMarketingTask, listMarketingTasks } from '@/server/services/marketing-department';

export const GET = handle(async ({ req, ctx, actor }) => listMarketingTasks(ctx, requireActor(actor), req.nextUrl.searchParams.get('open') !== 'false'));
export const POST = handle(async ({ req, ctx, actor }) => createMarketingTask(ctx, requireActor(actor), await parseBody(req, marketingTaskInputSchema)));
