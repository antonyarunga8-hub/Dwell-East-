import { supportTicketSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { createTicket, listTickets } from '@/server/services/support';
import type { SupportTicket } from '@dwell-east/domain';

const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
export const POST = handle(async ({ req, ctx, actor }) => createTicket(ctx, actor, await parseBody(req, supportTicketSchema)), { rateLimit: { limit: 5, windowMs: 10 * 60_000 } });
export const GET = handle(async ({ req, ctx, actor }) => {
  const s = req.nextUrl.searchParams.get('status');
  return listTickets(ctx, requireActor(actor), s && STATUSES.includes(s) ? (s as SupportTicket['status']) : undefined);
});
