import { handle, requireActor } from '@/server/http';
import { marketingOverview } from '@/server/services/marketing-department';

export const GET = handle(async ({ ctx, actor }) => marketingOverview(ctx, requireActor(actor)));
