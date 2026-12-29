import { marketingTaskUpdateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { updateMarketingTask } from '@/server/services/marketing-department';

export const PUT = handle<{ id: string }>(async ({ req, ctx, actor, params }) => updateMarketingTask(ctx, requireActor(actor), params.id, await parseBody(req, marketingTaskUpdateSchema)));
