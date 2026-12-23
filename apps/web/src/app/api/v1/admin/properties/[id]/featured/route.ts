import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { setFeatured } from '@/server/services/properties';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => {
  await setFeatured(ctx, requireActor(actor), params.id, (await parseBody(req, z.object({ featured: z.boolean() }))).featured);
  return { ok: true };
});
