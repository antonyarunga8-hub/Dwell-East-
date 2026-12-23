import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { registerPushToken } from '@/server/services/users';
export const POST = handle(async ({ req, ctx, actor }) => {
  const b = await parseBody(req, z.object({ token: z.string().max(200), platform: z.enum(['ios', 'android']) }));
  return registerPushToken(ctx, requireActor(actor), b.token, b.platform);
});
