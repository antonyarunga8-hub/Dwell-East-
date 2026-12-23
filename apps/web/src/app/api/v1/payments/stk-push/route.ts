import { paymentInitiateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { initiatePayment } from '@/server/services/payments';
export const POST = handle(async ({ req, ctx, actor }) => initiatePayment(ctx, requireActor(actor), await parseBody(req, paymentInitiateSchema)), { rateLimit: { limit: 5, windowMs: 5 * 60_000 } });
