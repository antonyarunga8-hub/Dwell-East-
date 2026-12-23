import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { reconcilePayment } from '@/server/services/payments';
const schema = z.object({ resolution: z.enum(['SUCCESSFUL', 'FAILED', 'REVERSED']), receipt: z.string().regex(/^[A-Z0-9]{8,12}$/).optional(), note: z.string().trim().min(5).max(1000) });
export const POST = handle<{ paymentId: string }>(async ({ req, ctx, actor, params }) => {
  await reconcilePayment(ctx, requireActor(actor), params.paymentId, await parseBody(req, schema));
  return { ok: true };
});
