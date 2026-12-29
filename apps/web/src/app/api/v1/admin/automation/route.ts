import { handle, requireActor } from '@/server/http';
import { automationOverview } from '@/server/services/automation-admin';

export const GET = handle(async ({ ctx, actor }) => automationOverview(ctx, requireActor(actor)));
