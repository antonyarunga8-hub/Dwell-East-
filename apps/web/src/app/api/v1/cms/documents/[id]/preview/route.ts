import { handle, requireActor } from '@/server/http';
import { createPreviewToken } from '@/server/services/cms';
export const POST = handle<{ id: string }>(async ({ ctx, actor, params }) => createPreviewToken(ctx, requireActor(actor), params.id));
