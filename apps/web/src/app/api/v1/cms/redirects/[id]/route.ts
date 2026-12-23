import { handle, requireActor } from '@/server/http';
import { deleteRedirect } from '@/server/services/cms';
export const DELETE = handle<{ id: string }>(async ({ ctx, actor, params }) => deleteRedirect(ctx, requireActor(actor), params.id));
