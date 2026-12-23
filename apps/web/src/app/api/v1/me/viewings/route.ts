import { handle, requireActor } from '@/server/http';
import { myViewings } from '@/server/services/users';
export const GET = handle(async ({ ctx, actor }) => myViewings(ctx, requireActor(actor)));
