import { requirePermission } from '@dwell-east/permissions';
import { handle, requireActor } from '@/server/http';
import { COLLECTIONS, type Where } from '@/server/store/types';
export const GET = handle(async ({ req, ctx, actor }) => {
  requirePermission(requireActor(actor), 'notification:monitor');
  const status = req.nextUrl.searchParams.get('status');
  const where: Where[] = status ? [['status', '==', status]] : [];
  const [notifications, executions] = await Promise.all([
    ctx.store.query(COLLECTIONS.notifications, { where, orderBy: [['createdAt', 'desc']], limit: 200 }),
    ctx.store.query(COLLECTIONS.automationExecutions, { where: [['status', 'in', ['PENDING', 'FAILED']]], limit: 100 }),
  ]);
  return { notifications, failedExecutions: executions };
});
