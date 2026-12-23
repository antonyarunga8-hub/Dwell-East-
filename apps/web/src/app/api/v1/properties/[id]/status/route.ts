import { propertyStatusChangeSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { changePropertyStatus } from '@/server/services/properties';

export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => {
  const b = await parseBody(req, propertyStatusChangeSchema);
  return changePropertyStatus(ctx, requireActor(actor), params.id, b.to, b.note);
});
