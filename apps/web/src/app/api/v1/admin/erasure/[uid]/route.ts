import { erasureDecisionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { declineErasure, eraseAccount } from '@/server/services/account-erasure';

/** ERASE permanently removes personal data. Both outcomes are audited. */
export const POST = handle<{ uid: string }>(async ({ req, ctx, actor, params }) => {
  const a = requireActor(actor);
  const d = await parseBody(req, erasureDecisionSchema);
  return d.decision === 'ERASE' ? eraseAccount(ctx, a, params.uid) : declineErasure(ctx, a, params.uid, d.reason);
});
