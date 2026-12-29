import { handle, requireActor } from '@/server/http';
import { marketingActivity } from '@/server/services/marketing-department';

export const GET = handle(async ({ ctx, actor }) => marketingActivity(ctx, requireActor(actor), 200));
