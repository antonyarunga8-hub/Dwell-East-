import { periodSchema } from '@dwell-east/validation';
import { handle, parseQuery, requireActor } from '@/server/http';
import { platformInsights } from '@/server/services/marketing-department';

export const GET = handle(async ({ req, ctx, actor }) => platformInsights(ctx, requireActor(actor), parseQuery(req, periodSchema)), { rateLimit: { limit: 60, windowMs: 10 * 60_000 } });
