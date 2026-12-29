import { handle, requireActor } from '@/server/http';
import { getOpportunity } from '@/server/services/sourcing';

export const GET = handle<{ id: string }>(async ({ ctx, actor, params }) => getOpportunity(ctx, requireActor(actor), params.id));
