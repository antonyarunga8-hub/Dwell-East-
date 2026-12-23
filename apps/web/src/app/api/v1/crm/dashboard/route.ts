import { handle, requireActor } from '@/server/http';
import { agentDashboard } from '@/server/services/crm';
export const GET = handle(async ({ ctx, actor }) => agentDashboard(ctx, requireActor(actor)));
