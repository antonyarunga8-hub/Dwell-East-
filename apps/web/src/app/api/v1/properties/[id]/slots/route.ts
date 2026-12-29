import { z } from '@dwell-east/validation';
import { handle, parseQuery } from '@/server/http';
import { availableSlots } from '@/server/services/availability';

/** Bookable viewing times for one Nairobi date. */
export const GET = handle<{ id: string }>(async ({ req, ctx, params }) => ({ slots: await availableSlots(ctx, params.id, parseQuery(req, z.object({ date: z.iso.date() })).date) }), { rateLimit: { limit: 120, windowMs: 60_000 } });
