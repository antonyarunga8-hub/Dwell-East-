import { cmsWorkflowActionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { runWorkflow } from '@/server/services/cms';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => runWorkflow(ctx, requireActor(actor), params.id, await parseBody(req, cmsWorkflowActionSchema)));
