import { responsibilitySchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { assignResponsibility } from '@/server/services/marketing-department';

export const PUT = handle<{ id: string }>(async ({ req, ctx, actor, params }) => assignResponsibility(ctx, requireActor(actor), params.id, (await parseBody(req, responsibilitySchema)).assigneeUids));
