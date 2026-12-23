import { viewingActionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { actOnViewing } from '@/server/services/viewings';

export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => actOnViewing(ctx, requireActor(actor), params.id, await parseBody(req, viewingActionSchema)));
