import { requirePermission } from '@dwell-east/permissions';
import { handle, requireActor } from '@/server/http';
import { COLLECTIONS } from '@/server/store/types';
/** Platform report computed from actual records (no estimated or illustrative figures). */
export const GET = handle(async ({ ctx, actor }) => {
  requirePermission(requireActor(actor), 'reports:platform');
  const c = (col: string, where: [string, '==' | 'in', unknown][] = []) => ctx.store.count(col, where);
  const [users, agencies, agents, available, pending, leads, converted, lost, viewings, payments, successful, reconciliation] = await Promise.all([
    c(COLLECTIONS.users), c(COLLECTIONS.agencies, [['status', '==', 'ACTIVE']]), c(COLLECTIONS.agents, [['active', '==', true]]),
    c(COLLECTIONS.properties, [['status', '==', 'AVAILABLE']]), c(COLLECTIONS.properties, [['status', '==', 'PENDING_REVIEW']]),
    c(COLLECTIONS.leads), c(COLLECTIONS.leads, [['stage', '==', 'CONVERTED']]), c(COLLECTIONS.leads, [['stage', '==', 'LOST']]),
    c(COLLECTIONS.viewings), c(COLLECTIONS.payments), c(COLLECTIONS.payments, [['status', '==', 'SUCCESSFUL']]), c(COLLECTIONS.payments, [['status', '==', 'RECONCILIATION_REQUIRED']]),
  ]);
  return { users, activeAgencies: agencies, activeAgents: agents, availableListings: available, pendingReview: pending, leads, converted, lost, conversionRate: converted + lost ? converted / (converted + lost) : null, viewings, payments, successfulPayments: successful, paymentsNeedingReconciliation: reconciliation, generatedAt: ctx.now().toISOString() };
});
