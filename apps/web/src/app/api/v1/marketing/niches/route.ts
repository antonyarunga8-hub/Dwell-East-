import { handle, requireActor } from '@/server/http';
import { listNiches } from '@/server/services/marketing-niches';

export const GET = handle(async ({ ctx, actor }) => listNiches(ctx, requireActor(actor)));
