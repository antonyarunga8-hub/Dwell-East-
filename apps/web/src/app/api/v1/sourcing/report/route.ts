import { handle, requireActor } from '@/server/http';
import { sourcingReport } from '@/server/services/sourcing';
export const GET = handle(async ({ ctx, actor }) => sourcingReport(ctx, requireActor(actor)));
