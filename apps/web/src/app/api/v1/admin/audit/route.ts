import { requirePermission } from '@dwell-east/permissions';
import { handle, requireActor } from '@/server/http';
import { COLLECTIONS, type Where } from '@/server/store/types';
export const GET = handle(async ({ req, ctx, actor }) => {
  requirePermission(requireActor(actor), 'audit:read');
  const kind = req.nextUrl.searchParams.get('kind');
  const id = req.nextUrl.searchParams.get('id');
  const where: Where[] = [];
  if (kind) where.push(['resource.kind', '==', kind]);
  if (id) where.push(['resource.id', '==', id]);
  return ctx.store.query(COLLECTIONS.auditLogs, { where, orderBy: [['at', 'desc']], limit: 200 });
});
