import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { markNotificationsRead, myNotifications } from '@/server/services/users';
export const GET = handle(async ({ ctx, actor }) => myNotifications(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => markNotificationsRead(ctx, requireActor(actor), (await parseBody(req, z.object({ ids: z.array(z.string().max(200)).max(100) }))).ids));
