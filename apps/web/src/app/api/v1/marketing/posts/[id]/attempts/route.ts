import { handle, requireActor } from '@/server/http';
import { postAttempts } from '@/server/services/marketing';

export const GET = handle<{ id: string }>(async ({ ctx, actor, params }) => postAttempts(ctx, requireActor(actor), params.id));
