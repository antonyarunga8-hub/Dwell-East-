import { handle, requireActor } from '@/server/http';
import { approveAsset } from '@/server/services/marketing-studio';

export const POST = handle<{ id: string }>(async ({ ctx, actor, params }) => approveAsset(ctx, requireActor(actor), params.id));
