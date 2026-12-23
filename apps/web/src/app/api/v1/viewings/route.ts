import { viewingRequestSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { agentViewings, requestViewing } from '@/server/services/viewings';

export const POST = handle(async ({ req, ctx, actor }) => requestViewing(ctx, actor, await parseBody(req, viewingRequestSchema)), { rateLimit: { limit: 10, windowMs: 10 * 60_000 } });
export const GET = handle(async ({ req, ctx, actor }) => {
  const scope = req.nextUrl.searchParams.get('scope') === 'agency' ? 'agency' : 'own';
  const from = req.nextUrl.searchParams.get('from') ?? new Date(Date.now() - 7 * 86400_000).toISOString();
  return agentViewings(ctx, requireActor(actor), scope, from);
});
