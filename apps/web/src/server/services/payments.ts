import { timingSafeEqual } from 'node:crypto';
import {
  DomainError, PAYMENT_TRANSITIONS, PAYMENT_PENDING_TIMEOUT_MINUTES, assertTransition, decideCallback, parseStkCallback, statusForResultCode,
  type Actor, type Payment, type PaymentEvent, type PaymentStatus, type Property, type Viewing, type DomainEvent, type ParsedStkCallback,
} from '@dwell-east/domain';
import { hasPermission, paymentVisibility, requirePermission } from '@dwell-east/permissions';
import { newId, fromMinorUnits } from '@dwell-east/utilities';
import type { PaymentStatusView } from '@dwell-east/contracts';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Tx } from '../store/types';
import { auditEntry, auditTx } from './audit';
import { dispatchEvents, makeEvent, recordEventTx } from './events';
import { paymentView } from './users';

/**
 * Payment amounts are platform settings that the client must approve. There are deliberately no defaults: until an admin
 * configures them (and PAYMENTS_ENABLED is set), initiation fails with PAYMENTS_DISABLED.
 */
export interface PaymentSettings {
  viewingDepositMinor: number | null;
  reservationDepositMinor: number | null;
  approvedBy: string | null;
  approvedAt: string | null;
}

export async function getPaymentSettings(ctx: ServiceContext): Promise<PaymentSettings> {
  return (await ctx.store.get<PaymentSettings>(COLLECTIONS.settings, 'payments')) ?? { viewingDepositMinor: null, reservationDepositMinor: null, approvedBy: null, approvedAt: null };
}

export async function updatePaymentSettings(ctx: ServiceContext, actor: Actor, input: { viewingDepositMinor: number | null; reservationDepositMinor: number | null }) {
  requirePermission(actor, 'settings:manage');
  const before = await getPaymentSettings(ctx);
  const next: PaymentSettings = { ...input, approvedBy: actor.uid, approvedAt: ctx.now().toISOString() };
  await ctx.store.set(COLLECTIONS.settings, 'payments', next);
  await ctx.store.create(COLLECTIONS.auditLogs, newId('aud'), auditEntry(ctx, actor, 'settings.payments_updated', { kind: 'settings', id: 'payments' }, { before, after: next }));
  return next;
}

function pevent(ctx: ServiceContext, paymentId: string, type: PaymentEvent['type'], from: PaymentStatus | null, to: PaymentStatus | null, payload: unknown, actorUid: string, id = newId('pev')): PaymentEvent {
  return { id, paymentId, type, from, to, payload, actorUid, at: ctx.now().toISOString() };
}

function transitionTx(tx: Tx, ctx: ServiceContext, p: Payment, to: PaymentStatus, patch: Partial<Payment>, actorUid: string, payload: unknown, events: DomainEvent[]) {
  assertTransition('Payment', PAYMENT_TRANSITIONS, p.status, to);
  const now = ctx.now().toISOString();
  const terminal = to === 'SUCCESSFUL' || to === 'FAILED' || to === 'CANCELLED' || to === 'REVERSED';
  tx.update(COLLECTIONS.payments, p.paymentId, { ...patch, status: to, updatedAt: now, ...(terminal ? { completedAt: now } : {}) });
  const ev = pevent(ctx, p.paymentId, 'STATUS_CHANGED', p.status, to, payload, actorUid);
  tx.create(COLLECTIONS.paymentEvents, ev.id, ev);
  const domainType = to === 'SUCCESSFUL' ? 'payment.confirmed' : to === 'RECONCILIATION_REQUIRED' ? 'payment.reconciliation_required' : to === 'FAILED' || to === 'CANCELLED' || to === 'EXPIRED' ? 'payment.failed' : null;
  if (domainType) {
    const d = makeEvent(ctx, domainType, actorUid, { kind: 'payment', id: p.paymentId }, { propertyId: p.propertyId, status: to });
    recordEventTx(tx, d);
    events.push(d);
  }
}

/** Steps 1–5 of the payment workflow. Never reports success: the result is PENDING until a verified callback arrives. */
export async function initiatePayment(ctx: ServiceContext, actor: Actor, input: { purpose: Payment['purpose']; propertyId: string; viewingId?: string; phone: string; idempotencyKey: string }): Promise<PaymentStatusView> {
  requirePermission(actor, 'payment:initiate');
  if (!ctx.env.PAYMENTS_ENABLED) throw new DomainError('PAYMENTS_DISABLED', 'M-Pesa payments are not yet enabled on Dwell East.');
  const daraja = ctx.integrations.daraja;
  if (!daraja) throw new DomainError('INTEGRATION_UNAVAILABLE', 'M-Pesa is not configured.');
  const settings = await getPaymentSettings(ctx);
  const amountMinor = input.purpose === 'VIEWING_DEPOSIT' ? settings.viewingDepositMinor : settings.reservationDepositMinor;
  if (!amountMinor || !settings.approvedAt) throw new DomainError('PAYMENTS_DISABLED', 'Deposit amounts have not been approved yet.');

  const property = await ctx.store.get<Property>(COLLECTIONS.properties, input.propertyId);
  if (!property || property.status !== 'AVAILABLE') throw new DomainError('VALIDATION_FAILED', 'This property is not accepting deposits');
  let viewing: Viewing | null = null;
  if (input.purpose === 'VIEWING_DEPOSIT') {
    if (!input.viewingId) throw new DomainError('VALIDATION_FAILED', 'A viewing is required for a viewing deposit');
    viewing = await ctx.store.get<Viewing>(COLLECTIONS.viewings, input.viewingId);
    if (!viewing || viewing.customerUid !== actor.uid || viewing.propertyId !== property.id) throw new DomainError('NOT_FOUND', 'Viewing not found');
    if (!['REQUESTED', 'CONFIRMED'].includes(viewing.status)) throw new DomainError('VALIDATION_FAILED', 'This viewing is not awaiting a deposit');
  }

  const now = ctx.now().toISOString();
  const events: DomainEvent[] = [];
  const { payment, created } = await ctx.store.transaction(async (tx) => {
    const mapping = await tx.get<{ paymentId: string; customerUid: string }>(COLLECTIONS.paymentIdempotency, input.idempotencyKey);
    if (mapping) {
      if (mapping.customerUid !== actor.uid) throw new DomainError('CONFLICT', 'Idempotency key already used');
      return { payment: (await tx.get<Payment>(COLLECTIONS.payments, mapping.paymentId))!, created: false };
    }
    const p: Payment = {
      paymentId: newId('pay'), idempotencyKey: input.idempotencyKey, customerUid: actor.uid, purpose: input.purpose, propertyId: property.id, viewingId: viewing?.id ?? null,
      agencyId: property.agencyId, agentId: property.agentId, amountMinor, currency: 'KES', msisdn: input.phone, status: 'INITIATED', provider: 'DARAJA', providerEnv: daraja.environment,
      merchantRequestId: null, checkoutRequestId: null, mpesaReceiptNumber: null, failureReason: null, initiatedAt: now, completedAt: null, updatedAt: now,
    };
    tx.create(COLLECTIONS.paymentIdempotency, input.idempotencyKey, { paymentId: p.paymentId, customerUid: actor.uid, createdAt: now });
    tx.create(COLLECTIONS.payments, p.paymentId, p);
    const ev = pevent(ctx, p.paymentId, 'CREATED', null, 'INITIATED', { purpose: p.purpose, amountMinor }, actor.uid);
    tx.create(COLLECTIONS.paymentEvents, ev.id, ev);
    auditTx(tx, auditEntry(ctx, actor, 'payment.initiated', { kind: 'payment', id: p.paymentId }, { after: { amountMinor, purpose: p.purpose }, agencyId: p.agencyId }));
    return { payment: p, created: true };
  });
  if (!created) return paymentView(payment); // retry with same key: never send a second STK push

  try {
    const r = await daraja.stkPush({ amount: fromMinorUnits(amountMinor), msisdn: input.phone, accountReference: property.reference.replace(/[^A-Z0-9]/gi, '').slice(0, 12), description: 'Dwell East' });
    await ctx.store.transaction(async (tx) => {
      const p = (await tx.get<Payment>(COLLECTIONS.payments, payment.paymentId))!;
      tx.create(COLLECTIONS.paymentCheckouts, r.checkoutRequestId, { paymentId: p.paymentId, merchantRequestId: r.merchantRequestId, createdAt: now });
      const ev = pevent(ctx, p.paymentId, 'STK_REQUESTED', 'INITIATED', 'PENDING', r, actor.uid);
      tx.create(COLLECTIONS.paymentEvents, ev.id, ev);
      transitionTx(tx, ctx, p, 'PENDING', { checkoutRequestId: r.checkoutRequestId, merchantRequestId: r.merchantRequestId }, actor.uid, null, events);
      const d = makeEvent(ctx, 'payment.initiated', actor.uid, { kind: 'payment', id: p.paymentId }, { propertyId: p.propertyId });
      recordEventTx(tx, d);
      events.push(d);
    });
  } catch (e) {
    await ctx.store.transaction(async (tx) => {
      const p = (await tx.get<Payment>(COLLECTIONS.payments, payment.paymentId))!;
      const ev = pevent(ctx, p.paymentId, 'STK_REQUEST_FAILED', 'INITIATED', 'FAILED', { message: (e as Error).message }, actor.uid);
      tx.create(COLLECTIONS.paymentEvents, ev.id, ev);
      transitionTx(tx, ctx, p, 'FAILED', { failureReason: 'Could not send the M-Pesa prompt' }, actor.uid, null, events);
    });
    await dispatchEvents(ctx, events);
    throw e instanceof DomainError ? e : new DomainError('INTEGRATION_FAILED', 'Could not reach M-Pesa. Please try again.');
  }
  await dispatchEvents(ctx, events);
  return paymentView((await ctx.store.get<Payment>(COLLECTIONS.payments, payment.paymentId))!);
}

export function verifyCallbackToken(ctx: ServiceContext, token: string): boolean {
  const expected = ctx.env.DARAJA_CALLBACK_TOKEN;
  if (!expected) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Steps 7–10: process a Daraja callback idempotently and transactionally.
 *  - The raw callback is always retained (payment_events) for audit.
 *  - A duplicate callback (same checkout + result) is detected by a deterministic event id and has no financial effect.
 *  - Receipt numbers are unique across all payments (payment_receipts/{receipt} create-if-absent).
 */
export async function processDarajaCallback(ctx: ServiceContext, body: unknown): Promise<{ outcome: string; paymentId: string | null }> {
  const cb = parseStkCallback(body);
  const events: DomainEvent[] = [];
  if (!cb) {
    const ev = pevent(ctx, 'UNMATCHED', 'CALLBACK_RECEIVED', null, null, body, 'daraja');
    await ctx.store.create(COLLECTIONS.paymentEvents, ev.id, ev);
    return { outcome: 'MALFORMED', paymentId: null };
  }
  const result = await ctx.store.transaction(async (tx) => applyProviderResultTx(tx, ctx, cb, body, 'CALLBACK', events));
  await dispatchEvents(ctx, events);
  return result;
}

async function applyProviderResultTx(tx: Tx, ctx: ServiceContext, cb: ParsedStkCallback, raw: unknown, source: 'CALLBACK' | 'QUERY', events: DomainEvent[]) {
  const mapping = await tx.get<{ paymentId: string }>(COLLECTIONS.paymentCheckouts, cb.checkoutRequestId);
  const dedupId = `pev_${source.toLowerCase()}_${cb.checkoutRequestId}_${cb.resultCode}`.replace(/[^A-Za-z0-9_]/g, '_');
  const already = await tx.get<PaymentEvent>(COLLECTIONS.paymentEvents, dedupId);
  const payment = mapping ? await tx.get<Payment>(COLLECTIONS.payments, mapping.paymentId) : null;
  const receiptDoc = cb.mpesaReceiptNumber ? await tx.get<{ paymentId: string }>(COLLECTIONS.paymentReceipts, cb.mpesaReceiptNumber) : null;

  if (!payment) {
    const ev = pevent(ctx, 'UNMATCHED', 'CALLBACK_RECEIVED', null, null, raw, 'daraja');
    tx.create(COLLECTIONS.paymentEvents, ev.id, ev);
    return { outcome: 'UNMATCHED', paymentId: null };
  }
  if (already) {
    const ev = pevent(ctx, payment.paymentId, 'CALLBACK_DUPLICATE', payment.status, payment.status, raw, 'daraja');
    tx.create(COLLECTIONS.paymentEvents, ev.id, ev);
    return { outcome: 'DUPLICATE', paymentId: payment.paymentId };
  }
  tx.create(COLLECTIONS.paymentEvents, dedupId, pevent(ctx, payment.paymentId, source === 'CALLBACK' ? 'CALLBACK_RECEIVED' : 'QUERY_RESULT', payment.status, null, raw, 'daraja', dedupId));

  let decision = decideCallback(payment, cb);
  if (decision.action === 'APPLY' && decision.to === 'SUCCESSFUL' && receiptDoc && receiptDoc.paymentId !== payment.paymentId) {
    decision = { action: 'FLAG', to: 'RECONCILIATION_REQUIRED', reason: 'Receipt number already linked to another payment' };
  }
  if (decision.action === 'IGNORE_DUPLICATE') return { outcome: 'IGNORED', paymentId: payment.paymentId };
  if (decision.action === 'APPLY' && decision.to === 'SUCCESSFUL') {
    tx.create(COLLECTIONS.paymentReceipts, cb.mpesaReceiptNumber!, { paymentId: payment.paymentId, checkoutRequestId: cb.checkoutRequestId, amount: cb.amount, transactionDate: cb.transactionDate, createdAt: ctx.now().toISOString() });
    transitionTx(tx, ctx, payment, 'SUCCESSFUL', { mpesaReceiptNumber: cb.mpesaReceiptNumber }, 'daraja', { resultDesc: cb.resultDesc }, events);
    if (payment.viewingId) tx.update(COLLECTIONS.viewings, payment.viewingId, { depositPaymentId: payment.paymentId, updatedAt: ctx.now().toISOString() });
    return { outcome: 'SUCCESSFUL', paymentId: payment.paymentId };
  }
  transitionTx(tx, ctx, payment, decision.to, { failureReason: decision.reason.slice(0, 300) }, 'daraja', { resultCode: cb.resultCode }, events);
  return { outcome: decision.to, paymentId: payment.paymentId };
}

/** Step 12 (cron): resolve stale PENDING payments via STK query, otherwise mark EXPIRED. Never marks success without a receipt. */
export async function sweepPendingPayments(ctx: ServiceContext) {
  const cutoff = new Date(ctx.now().getTime() - PAYMENT_PENDING_TIMEOUT_MINUTES * 60_000).toISOString();
  const stale = await ctx.store.query<Payment>(COLLECTIONS.payments, { where: [['status', '==', 'PENDING'], ['initiatedAt', '<=', cutoff]], limit: 100 });
  let resolved = 0;
  for (const p of stale) {
    const events: DomainEvent[] = [];
    let query: Awaited<ReturnType<NonNullable<ServiceContext['integrations']['daraja']>['stkQuery']>> | null = null;
    if (ctx.integrations.daraja && p.checkoutRequestId) query = await ctx.integrations.daraja.stkQuery(p.checkoutRequestId).catch(() => null);
    await ctx.store.transaction(async (tx) => {
      const fresh = await tx.get<Payment>(COLLECTIONS.payments, p.paymentId);
      if (!fresh || fresh.status !== 'PENDING') return;
      if (query && query.resultCode != null && statusForResultCode(query.resultCode) !== 'SUCCESSFUL') {
        // A failed/cancelled query result is authoritative. A successful query has no receipt, so we wait for the callback
        // and fall through to EXPIRED → any late callback is flagged for reconciliation rather than auto-credited.
        await applyProviderResultTx(tx, ctx, { merchantRequestId: fresh.merchantRequestId ?? '', checkoutRequestId: fresh.checkoutRequestId!, resultCode: query.resultCode, resultDesc: query.resultDesc, mpesaReceiptNumber: null, amount: null, phoneNumber: null, transactionDate: null }, query.raw, 'QUERY', events);
      } else {
        const target: PaymentStatus = query?.resultCode === 0 ? 'RECONCILIATION_REQUIRED' : 'EXPIRED';
        transitionTx(tx, ctx, fresh, target, { failureReason: target === 'EXPIRED' ? 'No confirmation received from M-Pesa in time' : 'M-Pesa reports success but no callback/receipt was received' }, 'system', query?.raw ?? null, events);
      }
      resolved++;
    });
    await dispatchEvents(ctx, events);
  }
  return resolved;
}

/** Admin reconciliation with mandatory note; success requires a receipt number that is not already used. */
export async function reconcilePayment(ctx: ServiceContext, actor: Actor, paymentId: string, input: { resolution: 'SUCCESSFUL' | 'FAILED' | 'REVERSED'; receipt?: string; note: string }) {
  requirePermission(actor, 'payment:reconcile');
  const events: DomainEvent[] = [];
  await ctx.store.transaction(async (tx) => {
    const p = await tx.get<Payment>(COLLECTIONS.payments, paymentId);
    if (!p) throw new DomainError('NOT_FOUND', 'Payment not found');
    const receiptTaken = input.receipt ? await tx.get(COLLECTIONS.paymentReceipts, input.receipt) : null;
    if (input.resolution === 'SUCCESSFUL') {
      if (!input.receipt || !/^[A-Z0-9]{8,12}$/.test(input.receipt)) throw new DomainError('VALIDATION_FAILED', 'A valid M-Pesa receipt number is required');
      if (receiptTaken) throw new DomainError('CONFLICT', 'Receipt already linked to a payment');
      tx.create(COLLECTIONS.paymentReceipts, input.receipt, { paymentId, checkoutRequestId: p.checkoutRequestId, amount: null, transactionDate: null, createdAt: ctx.now().toISOString(), manual: true });
    }
    const ev = pevent(ctx, paymentId, 'MANUAL_RECONCILIATION', p.status, input.resolution, { note: input.note, receipt: input.receipt ?? null }, actor.uid);
    tx.create(COLLECTIONS.paymentEvents, ev.id, ev);
    transitionTx(tx, ctx, p, input.resolution, input.resolution === 'SUCCESSFUL' ? { mpesaReceiptNumber: input.receipt! } : { failureReason: input.note }, actor.uid, null, events);
    auditTx(tx, auditEntry(ctx, actor, 'payment.reconciled', { kind: 'payment', id: paymentId }, { before: { status: p.status }, after: { status: input.resolution, note: input.note }, agencyId: p.agencyId }));
  });
  await dispatchEvents(ctx, events);
}

export async function getPaymentForActor(ctx: ServiceContext, actor: Actor, paymentId: string): Promise<PaymentStatusView | (Payment & { events: PaymentEvent[] })> {
  const p = await ctx.store.get<Payment>(COLLECTIONS.payments, paymentId);
  if (!p) throw new DomainError('NOT_FOUND', 'Payment not found');
  const vis = paymentVisibility(actor, p);
  if (vis === 'NONE') throw new DomainError('NOT_FOUND', 'Payment not found');
  if (vis === 'STATUS_ONLY') return paymentView(p);
  const events = await ctx.store.query<PaymentEvent>(COLLECTIONS.paymentEvents, { where: [['paymentId', '==', paymentId]], orderBy: [['at', 'asc']], limit: 200 });
  return { ...p, events };
}

export async function listPaymentsAdmin(ctx: ServiceContext, actor: Actor, status?: PaymentStatus) {
  if (!hasPermission(actor, 'payment:read:any')) throw new DomainError('FORBIDDEN', 'Not allowed');
  return ctx.store.query<Payment>(COLLECTIONS.payments, { where: status ? [['status', '==', status]] : [], orderBy: [['initiatedAt', 'desc']], limit: 200 });
}

/** Public, non-sensitive payment availability (what the customer would be asked to pay, if anything). */
export async function publicPaymentConfig(ctx: ServiceContext) {
  const s = await getPaymentSettings(ctx);
  const enabled = ctx.env.PAYMENTS_ENABLED && !!ctx.integrations.daraja && !!s.approvedAt;
  return {
    enabled,
    environment: ctx.integrations.daraja?.environment ?? null,
    viewingDepositMinor: enabled ? s.viewingDepositMinor : null,
    reservationDepositMinor: enabled ? s.reservationDepositMinor : null,
  };
}
