import { handle, requireActor } from '@/server/http';
import { listResponsibilities } from '@/server/services/marketing-department';

export const GET = handle(async ({ ctx, actor }) => listResponsibilities(ctx, requireActor(actor)));
