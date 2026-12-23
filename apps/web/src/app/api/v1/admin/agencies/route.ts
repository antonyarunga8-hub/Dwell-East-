import { z } from 'zod';
import { requirePermission } from '@dwell-east/permissions';
import { handle, parseBody, requireActor } from '@/server/http';
import { COLLECTIONS } from '@/server/store/types';
import { approveAgency } from '@/server/services/agencies';
export const GET = handle(async ({ ctx, actor }) => {
  requirePermission(requireActor(actor), 'agency:approve');
  return ctx.store.query(COLLECTIONS.agencies, { orderBy: [['createdAt', 'desc']], limit: 300 });
});
export const POST = handle(async ({ req, ctx, actor }) => {
  const b = await parseBody(req, z.object({ agencyId: z.string().max(128), approve: z.boolean() }));
  await approveAgency(ctx, requireActor(actor), b.agencyId, b.approve);
  return { ok: true };
});
