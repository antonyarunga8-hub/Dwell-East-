import { handle, requireActor } from '@/server/http';
import { myTickets } from '@/server/services/support';

export const GET = handle(async ({ ctx, actor }) => myTickets(ctx, requireActor(actor)));
