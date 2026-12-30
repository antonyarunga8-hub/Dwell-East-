import { handle, requireActor } from '@/server/http';
import { testAi } from '@/server/services/marketing-ai';

export const POST = handle(async ({ ctx, actor }) => testAi(ctx, requireActor(actor)), { rateLimit: { limit: 5, windowMs: 60_000 } });
