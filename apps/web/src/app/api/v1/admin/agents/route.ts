import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { approveIndependentAgent, listAgentsAdmin } from '@/server/services/agencies';

export const GET = handle(async ({ ctx, actor }) => listAgentsAdmin(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => {
  await approveIndependentAgent(ctx, requireActor(actor), (await parseBody(req, z.object({ agentId: z.string().max(128) }))).agentId);
  return { ok: true };
});
