import { handle, requireActor } from '@/server/http';
import { myEnquiries } from '@/server/services/users';
export const GET = handle(async ({ ctx, actor }) => myEnquiries(ctx, requireActor(actor)));
