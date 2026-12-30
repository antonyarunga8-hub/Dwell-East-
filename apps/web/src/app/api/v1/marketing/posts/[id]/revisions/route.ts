import { handle, requireActor } from '@/server/http';
import { postRevisions } from '@/server/services/marketing';

export const GET = handle<{ id: string }>(async ({ ctx, actor, params }) => postRevisions(ctx, requireActor(actor), params.id));
