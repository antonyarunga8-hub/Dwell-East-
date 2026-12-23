import { handle, requireActor } from '@/server/http';
import { getPaymentForActor } from '@/server/services/payments';
export const GET = handle<{ paymentId: string }>(async ({ ctx, actor, params }) => getPaymentForActor(ctx, requireActor(actor), params.paymentId));
