import { handle, requireActor } from '@/server/http';
import { runJobByHand } from '@/server/services/jobs';

export const POST = handle<{ job: string }>(async ({ ctx, actor, params }) => runJobByHand(ctx, requireActor(actor), params.job), { rateLimit: { limit: 30, windowMs: 10 * 60_000 } });
