import { pipelineActionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { actOnPipeline, getPipeline } from '@/server/services/marketing-department';

export const GET = handle<{ id: string }>(async ({ ctx, actor, params }) => getPipeline(ctx, requireActor(actor), params.id));
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => actOnPipeline(ctx, requireActor(actor), params.id, await parseBody(req, pipelineActionSchema)));
