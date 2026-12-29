import { handle, requireActor } from '@/server/http';
import { listErasureRequests } from '@/server/services/account-erasure';

export const GET = handle(async ({ ctx, actor }) => listErasureRequests(ctx, requireActor(actor)));
