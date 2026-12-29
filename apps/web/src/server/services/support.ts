import 'server-only';
import { DomainError, type Actor, type SupportReply, type SupportTicket } from '@dwell-east/domain';
import { hasPermission, requirePermission } from '@dwell-east/permissions';
import { newId } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';
import { auditEntry, auditTx } from './audit';
import { dispatchEvents, makeEvent, recordEventTx } from './events';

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

/** What the customer may see: never internal notes or who is assigned. */
const customerView = ({ id, subject, message, category, status, replies, createdAt, updatedAt }: SupportTicket) =>
  ({ id, subject, message, category, status, createdAt, updatedAt, replies: (replies ?? []).map((r) => ({ id: r.id, from: r.from, body: r.body, at: r.at })) });

export async function myTickets(ctx: ServiceContext, actor: Actor) {
  return (await ctx.store.query<SupportTicket>(COLLECTIONS.supportTickets, { where: [['uid', '==', actor.uid]], orderBy: [['createdAt', 'desc']], limit: 100 })).map(customerView);
}

/** One conversation per ticket. Staff replies are emailed when a provider is configured; the result is recorded, never assumed. */
export async function replyToTicket(ctx: ServiceContext, actor: Actor, id: string, body: string) {
  const reply: SupportReply = { id: newId('rpl'), from: 'CUSTOMER', authorUid: actor.uid, body, at: ctx.now().toISOString(), emailStatus: null };
  const ticket = await ctx.store.transaction(async (tx) => {
    const t = await tx.get<SupportTicket>(COLLECTIONS.supportTickets, id);
    const owner = !!t?.uid && t.uid === actor.uid;
    const staff = hasPermission(actor, 'support:manage') && !owner;
    if (!t || (!owner && !staff)) throw new DomainError('NOT_FOUND', 'Request not found');
    if (t.status === 'CLOSED') throw new DomainError('INVALID_TRANSITION', 'This request is closed. Please open a new one.');
    const replies = t.replies ?? [];
    if (replies.length >= 200) throw new DomainError('CONFLICT', 'This conversation is full. Please open a new request.');
    reply.from = staff ? 'STAFF' : 'CUSTOMER';
    const status: SupportTicket['status'] = staff ? (t.status === 'OPEN' ? 'IN_PROGRESS' : t.status) : t.status === 'RESOLVED' ? 'OPEN' : t.status;
    const patch = { replies: [...replies, reply], status, updatedAt: reply.at, ...(staff && !t.assigneeUid ? { assigneeUid: actor.uid } : {}) };
    tx.update(COLLECTIONS.supportTickets, id, patch);
    if (staff) auditTx(tx, auditEntry(ctx, actor, 'support.replied', { kind: 'support_ticket', id }, { after: { replyId: reply.id } }));
    return { ...t, ...patch };
  });
  if (reply.from === 'STAFF') {
    let emailStatus: SupportReply['emailStatus'] = 'SKIPPED';
    if (ctx.integrations.email) {
      emailStatus = await ctx.integrations.email.send({ to: ticket.email, subject: `Re: ${ticket.subject}`, text: body, idempotencyKey: reply.id }).then(() => 'SUBMITTED' as const, () => 'FAILED' as const);
    }
    const ev = ticket.uid ? makeEvent(ctx, 'support.replied', actor.uid, { kind: 'support_ticket', id }, { uid: ticket.uid, subject: ticket.subject }) : null;
    await ctx.store.transaction(async (tx) => {
      const fresh = (await tx.get<SupportTicket>(COLLECTIONS.supportTickets, id))!;
      ticket.replies = (fresh.replies ?? []).map((r) => (r.id === reply.id ? { ...r, emailStatus } : r));
      tx.update(COLLECTIONS.supportTickets, id, { replies: ticket.replies });
      if (ev) recordEventTx(tx, ev);
    });
    if (ev) await dispatchEvents(ctx, [ev]);
    return ticket;
  }
  return customerView(ticket);
}
