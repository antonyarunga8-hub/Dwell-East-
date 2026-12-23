import { handle, requireActor } from '@/server/http';
import { myPayments } from '@/server/services/users';
export const GET = handle(async ({ ctx, actor }) => myPayments(ctx, requireActor(actor)));
