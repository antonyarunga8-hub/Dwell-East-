import { leadAssignSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { assignLead } from '@/server/services/crm';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => {
  const b = await parseBody(req, leadAssignSchema);
  return assignLead(ctx, requireActor(actor), params.id, b.agentId, b.reason);
});
