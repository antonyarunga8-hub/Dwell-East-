import { handle, requireActor } from '@/server/http';
import { getLeadDetail } from '@/server/services/crm';
export const GET = handle<{ id: string }>(async ({ ctx, actor, params }) => getLeadDetail(ctx, requireActor(actor), params.id));
