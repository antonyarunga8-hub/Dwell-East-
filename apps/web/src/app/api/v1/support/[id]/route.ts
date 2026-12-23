import { supportTicketUpdateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { updateTicket } from '@/server/services/support';
export const PATCH = handle<{ id: string }>(async ({ req, ctx, actor, params }) => updateTicket(ctx, requireActor(actor), params.id, await parseBody(req, supportTicketUpdateSchema)));
