import { leadStageChangeSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { changeLeadStage } from '@/server/services/crm';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => {
  const b = await parseBody(req, leadStageChangeSchema);
  return changeLeadStage(ctx, requireActor(actor), params.id, b.to, { lostReason: b.lostReason, note: b.note });
});
