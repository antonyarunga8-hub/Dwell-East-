import type { TransitionMap } from './state-machine';

/**
 * Payment domain — ADR-002 financial identifier design:
 *   paymentId          internal, immutable, never changes (document id of `payments/{paymentId}`)
 *   idempotencyKey     client-supplied per checkout attempt; unique mapping in `payment_idempotency/{key}`
 *   checkoutRequestId  Daraja's CheckoutRequestID; unique mapping in `payment_checkouts/{checkoutRequestId}`
 *   mpesaReceiptNumber settled M-Pesa receipt; unique mapping in `payment_receipts/{receipt}`
 * The payment document id is never re-keyed from checkout id to receipt.
 */
export const PAYMENT_STATUSES = ['INITIATED', 'PENDING', 'SUCCESSFUL', 'FAILED', 'CANCELLED', 'EXPIRED', 'REVERSED', 'RECONCILIATION_REQUIRED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_TRANSITIONS: TransitionMap<PaymentStatus> = {
  INITIATED: ['PENDING', 'FAILED'],
  PENDING: ['SUCCESSFUL', 'FAILED', 'CANCELLED', 'EXPIRED', 'RECONCILIATION_REQUIRED'],
  // A success callback arriving after local expiry is never auto-credited: it is reviewed.
  EXPIRED: ['RECONCILIATION_REQUIRED', 'FAILED'],
  RECONCILIATION_REQUIRED: ['SUCCESSFUL', 'FAILED', 'CANCELLED', 'REVERSED'],
  SUCCESSFUL: ['REVERSED'],
  FAILED: [],
  CANCELLED: [],
  REVERSED: [],
};

export const TERMINAL_PAYMENT_STATUSES: readonly PaymentStatus[] = ['SUCCESSFUL', 'FAILED', 'CANCELLED', 'REVERSED'];

export const PAYMENT_PURPOSES = ['VIEWING_DEPOSIT', 'RESERVATION_DEPOSIT'] as const;
export type PaymentPurpose = (typeof PAYMENT_PURPOSES)[number];

/** STK prompts expire on the handset after ~60s; we wait longer for a late callback before marking EXPIRED. */
export const PAYMENT_PENDING_TIMEOUT_MINUTES = 5;

export interface ParsedStkCallback {
  merchantRequestId: string;
  checkoutRequestId: string;
  resultCode: number;
  resultDesc: string;
  mpesaReceiptNumber: string | null;
  amount: number | null;
  phoneNumber: string | null;
  transactionDate: string | null;
}

/** Parse a Daraja STK Push callback body. Returns null if it does not have the documented shape. */
export function parseStkCallback(body: unknown): ParsedStkCallback | null {
  const cb = (body as { Body?: { stkCallback?: Record<string, unknown> } })?.Body?.stkCallback;
  if (!cb || typeof cb !== 'object') return null;
  const { MerchantRequestID, CheckoutRequestID, ResultCode, ResultDesc, CallbackMetadata } = cb as Record<string, unknown>;
  if (typeof CheckoutRequestID !== 'string' || typeof MerchantRequestID !== 'string') return null;
  const code = typeof ResultCode === 'number' ? ResultCode : Number(ResultCode);
  if (!Number.isFinite(code)) return null;
  const items = ((CallbackMetadata as { Item?: { Name: string; Value?: unknown }[] })?.Item ?? []) as { Name: string; Value?: unknown }[];
  const get = (name: string) => items.find((i) => i.Name === name)?.Value;
  const receipt = get('MpesaReceiptNumber');
  const amount = get('Amount');
  const phone = get('PhoneNumber');
  const date = get('TransactionDate');
  return {
    merchantRequestId: MerchantRequestID,
    checkoutRequestId: CheckoutRequestID,
    resultCode: code,
    resultDesc: typeof ResultDesc === 'string' ? ResultDesc : '',
    mpesaReceiptNumber: typeof receipt === 'string' && /^[A-Z0-9]{8,12}$/.test(receipt) ? receipt : null,
    amount: typeof amount === 'number' ? amount : amount != null ? Number(amount) : null,
    phoneNumber: phone != null ? String(phone) : null,
    transactionDate: date != null ? String(date) : null,
  };
}

/** Daraja result codes → payment outcome. Unknown codes fail closed (FAILED, never SUCCESSFUL). */
export function statusForResultCode(code: number): PaymentStatus {
  if (code === 0) return 'SUCCESSFUL';
  if (code === 1032) return 'CANCELLED'; // Request cancelled by user
  if (code === 1037) return 'EXPIRED'; // DS timeout, user cannot be reached
  return 'FAILED'; // e.g. 1 insufficient funds, 2001 wrong PIN, 1001 subscriber busy
}

export interface PaymentForCallback {
  status: PaymentStatus;
  amountMinor: number;
  msisdn: string;
}

export type CallbackDecision =
  | { action: 'APPLY'; to: PaymentStatus; reason: string }
  | { action: 'IGNORE_DUPLICATE'; reason: string }
  | { action: 'FLAG'; to: 'RECONCILIATION_REQUIRED'; reason: string };

/**
 * Pure decision: what a verified callback does to a payment. Called inside a transaction by the payment service, which
 * also enforces receipt uniqueness. Never credits on amount mismatch or missing receipt.
 */
export function decideCallback(payment: PaymentForCallback, cb: ParsedStkCallback): CallbackDecision {
  const target = statusForResultCode(cb.resultCode);
  if (TERMINAL_PAYMENT_STATUSES.includes(payment.status)) {
    return { action: 'IGNORE_DUPLICATE', reason: `Payment already ${payment.status}` };
  }
  if (target === 'SUCCESSFUL') {
    if (!cb.mpesaReceiptNumber) return { action: 'FLAG', to: 'RECONCILIATION_REQUIRED', reason: 'Success callback without a valid receipt number' };
    if (cb.amount == null || Math.round(cb.amount * 100) !== payment.amountMinor) {
      return { action: 'FLAG', to: 'RECONCILIATION_REQUIRED', reason: `Amount mismatch: expected ${payment.amountMinor / 100}, got ${cb.amount}` };
    }
    if (payment.status === 'EXPIRED') return { action: 'FLAG', to: 'RECONCILIATION_REQUIRED', reason: 'Success callback after local expiry' };
    if (payment.status === 'RECONCILIATION_REQUIRED') return { action: 'IGNORE_DUPLICATE', reason: 'Awaiting manual reconciliation' };
    return { action: 'APPLY', to: 'SUCCESSFUL', reason: cb.resultDesc || 'Confirmed by Daraja callback' };
  }
  if (payment.status === 'RECONCILIATION_REQUIRED' || payment.status === 'EXPIRED') {
    return target === 'EXPIRED' ? { action: 'IGNORE_DUPLICATE', reason: 'Already expired' } : { action: 'APPLY', to: 'FAILED', reason: cb.resultDesc };
  }
  return { action: 'APPLY', to: target, reason: cb.resultDesc || `Result code ${cb.resultCode}` };
}
