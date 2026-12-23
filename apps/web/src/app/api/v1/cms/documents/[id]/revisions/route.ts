import { handle, requireActor } from '@/server/http';
import { listRevisions } from '@/server/services/cms';
export const GET = handle<{ id: string }>(async ({ ctx, actor, params }) => listRevisions(ctx, requireActor(actor), params.id));
