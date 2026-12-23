import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { getPaymentSettings, updatePaymentSettings } from '@/server/services/payments';
import { requirePermission } from '@dwell-east/permissions';
export const GET = handle(async ({ ctx, actor }) => { requirePermission(requireActor(actor), 'payment:read:any'); return getPaymentSettings(ctx); });
export const PUT = handle(async ({ req, ctx, actor }) => updatePaymentSettings(ctx, requireActor(actor), await parseBody(req, z.object({ viewingDepositMinor: z.number().int().positive().max(100_000_000).nullable(), reservationDepositMinor: z.number().int().positive().max(1_000_000_000).nullable() }))));
