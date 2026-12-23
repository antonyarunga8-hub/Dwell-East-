import { PAYMENT_STATUSES } from '@dwell-east/domain';
import { handle, requireActor } from '@/server/http';
import { listPaymentsAdmin } from '@/server/services/payments';
export const GET = handle(async ({ req, ctx, actor }) => {
  const s = req.nextUrl.searchParams.get('status');
  return listPaymentsAdmin(ctx, requireActor(actor), s && (PAYMENT_STATUSES as readonly string[]).includes(s) ? (s as (typeof PAYMENT_STATUSES)[number]) : undefined);
});
