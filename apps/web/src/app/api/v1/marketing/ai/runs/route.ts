import { aiRequestSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { listAiRuns, runAi } from '@/server/services/marketing-ai';

/** An answer can take over a minute. The host must allow it. */
export const maxDuration = 120;
export const GET = handle(async ({ ctx, actor }) => listAiRuns(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => runAi(ctx, requireActor(actor), await parseBody(req, aiRequestSchema)), { rateLimit: { limit: 10, windowMs: 60_000 } });
