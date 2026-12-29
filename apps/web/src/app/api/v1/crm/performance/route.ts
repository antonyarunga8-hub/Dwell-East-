import { periodSchema } from '@dwell-east/validation';
import { handle, parseQuery, requireActor } from '@/server/http';
import { agentPerformance } from '@/server/services/performance';

export const GET = handle(async ({ req, ctx, actor }) => agentPerformance(ctx, requireActor(actor), parseQuery(req, periodSchema)));
