import { newId } from '@dwell-east/utilities';
import type { Actor, AuditLog } from '@dwell-east/domain';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Tx } from '../store/types';

export function auditEntry(ctx: ServiceContext, actor: Actor, action: string, resource: { kind: string; id: string }, opts: { before?: unknown; after?: unknown; agencyId?: string | null; ip?: string | null } = {}): AuditLog {
  return {
    id: newId('aud'),
    actorUid: actor.uid,
    actorRoles: actor.roles,
    action,
    resource,
    agencyId: opts.agencyId ?? null,
    before: opts.before ?? null,
    after: opts.after ?? null,
    ip: opts.ip ?? null,
    at: ctx.now().toISOString(),
  };
}

/** Write an audit entry inside the same transaction as the change it records. */
export function auditTx(tx: Tx, entry: AuditLog) {
  tx.create(COLLECTIONS.auditLogs, entry.id, entry);
}

export async function audit(ctx: ServiceContext, entry: AuditLog) {
  await ctx.store.create(COLLECTIONS.auditLogs, entry.id, entry);
}
