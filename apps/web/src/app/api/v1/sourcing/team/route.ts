import { handle, requireActor } from '@/server/http';
import { sourcingTeam } from '@/server/services/sourcing';
export const GET = handle(async ({ ctx, actor }) => sourcingTeam(ctx, requireActor(actor)));
