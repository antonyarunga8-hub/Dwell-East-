import { handle, requireActor } from '@/server/http';
import { listAssets } from '@/server/services/marketing-studio';

export const GET = handle(async ({ ctx, actor }) => listAssets(ctx, requireActor(actor)));
