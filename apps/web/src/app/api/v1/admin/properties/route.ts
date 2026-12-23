import { handle, requireActor } from '@/server/http';
import { moderationQueue } from '@/server/services/properties';
export const GET = handle(async ({ ctx, actor }) => moderationQueue(ctx, requireActor(actor)));
