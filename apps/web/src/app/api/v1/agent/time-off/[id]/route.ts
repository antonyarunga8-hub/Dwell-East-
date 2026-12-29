import { handle, requireActor } from '@/server/http';
import { removeTimeOff } from '@/server/services/availability';

export const DELETE = handle<{ id: string }>(async ({ ctx, actor, params }) => removeTimeOff(ctx, requireActor(actor), params.id));
