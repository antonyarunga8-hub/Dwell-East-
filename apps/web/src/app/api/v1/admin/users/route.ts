import { requirePermission } from '@dwell-east/permissions';
import { roleAssignmentSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { COLLECTIONS } from '@/server/store/types';
import { setUserRoles } from '@/server/services/users';
export const GET = handle(async ({ ctx, actor }) => {
  requirePermission(requireActor(actor), 'user:read');
  return ctx.store.query(COLLECTIONS.users, { orderBy: [['createdAt', 'desc']], limit: 200 });
});
export const POST = handle(async ({ req, ctx, actor }) => {
  const b = await parseBody(req, roleAssignmentSchema);
  await setUserRoles(ctx, requireActor(actor), b.uid, b.roles);
  return { ok: true };
});
