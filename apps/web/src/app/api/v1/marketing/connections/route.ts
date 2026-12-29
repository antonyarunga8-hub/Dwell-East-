import { handle, requireActor } from '@/server/http';
import { listConnections } from '@/server/services/marketing-department';

/** Names of missing settings only. Values never leave the server. */
export const GET = handle(async ({ ctx, actor }) => listConnections(ctx, requireActor(actor)));
