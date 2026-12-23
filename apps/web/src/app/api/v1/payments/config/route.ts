import { handle } from '@/server/http';
import { publicPaymentConfig } from '@/server/services/payments';
export const GET = handle(async ({ ctx }) => publicPaymentConfig(ctx));
