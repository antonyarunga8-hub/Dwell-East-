import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { setAgentActive } from '@/server/services/agencies';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => {
  await setAgentActive(ctx, requireActor(actor), params.id, (await parseBody(req, z.object({ active: z.boolean() }))).active);
  return { ok: true };
});
