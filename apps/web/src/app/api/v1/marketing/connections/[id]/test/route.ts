import { handle, requireActor } from '@/server/http';
import { testConnection } from '@/server/services/marketing-department';

export const POST = handle<{ id: string }>(async ({ ctx, actor, params }) => testConnection(ctx, requireActor(actor), params.id), { rateLimit: { limit: 20, windowMs: 10 * 60_000 } });
