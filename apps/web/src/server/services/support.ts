import 'server-only';
import { DomainError, type Actor, type SupportTicket } from '@dwell-east/domain';
import { requirePermission } from '@dwell-east/permissions';
import { newId } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';
import { auditEntry, auditTx } from './audit';

type TicketNote = { id: string; ticketId: string; authorUid: string; body: string; at: string };
export type SupportTicketWithNotes = SupportTicket & { notes?: TicketNote[] };

/** Public intake (signed-in or anonymous). */
export async function createTicket(ctx: ServiceContext, actor: Actor | null, input: { email: string; subject: string; message: string; category: SupportTicket['category'] }) {
  const now = ctx.now().toISOString();
  const t: SupportTicket = { id: newId('tkt'), uid: actor?.uid ?? null, email: input.email, subject: input.subject, message: input.message, category: input.category, status: 'OPEN', assigneeUid: null, createdAt: now, updatedAt: now };
  await ctx.store.create(COLLECTIONS.supportTickets, t.id, t);
  return { ticketId: t.id };
}

export async function listTickets(ctx: ServiceContext, actor: Actor, status?: SupportTicket['status']) {
  requirePermission(actor, 'support:manage');
  return ctx.store.query<SupportTicketWithNotes>(COLLECTIONS.supportTickets, { where: status ? [['status', '==', status]] : [], orderBy: [['createdAt', 'desc']], limit: 200 });
}

/** Staff update: status changes and assignment are audited; internal notes are kept on the ticket (bounded). */
export async function updateTicket(ctx: ServiceContext, actor: Actor, id: string, input: { status?: SupportTicket['status']; assignToMe?: boolean; note?: string }) {
  requirePermission(actor, 'support:manage');
  return ctx.store.transaction(async (tx) => {
    const t = await tx.get<SupportTicketWithNotes>(COLLECTIONS.supportTickets, id);
    if (!t) throw new DomainError('NOT_FOUND', 'Ticket not found');
    if ((t.status === 'CLOSED') && input.status && input.status !== 'OPEN') throw new DomainError('INVALID_TRANSITION', 'Re-open a closed ticket before changing it');
    const now = ctx.now().toISOString();
    const notes = [...(t.notes ?? [])];
    if (input.note) {
      if (notes.length >= 100) throw new DomainError('CONFLICT', 'Note limit reached for this ticket');
      notes.push({ id: newId('tkn'), ticketId: id, authorUid: actor.uid, body: input.note, at: now });
    }
    const patch: Partial<SupportTicketWithNotes> = { updatedAt: now, notes, ...(input.status ? { status: input.status } : {}), ...(input.assignToMe ? { assigneeUid: actor.uid } : {}) };
    tx.update(COLLECTIONS.supportTickets, id, patch);
    auditTx(tx, auditEntry(ctx, actor, 'support.updated', { kind: 'support_ticket', id }, { before: { status: t.status, assigneeUid: t.assigneeUid }, after: { status: patch.status ?? t.status, assigneeUid: patch.assigneeUid ?? t.assigneeUid, noteAdded: !!input.note } }));
    return { ...t, ...patch } as SupportTicketWithNotes;
  });
}
