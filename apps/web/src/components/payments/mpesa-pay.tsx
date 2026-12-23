'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { PaymentStatusView } from '@dwell-east/contracts';
import { Button, Field, Input, Modal } from '@/components/ui';
import { errorMessage, fieldErrorsOf, useSession } from '@/lib/session';
import { fmtMoneyMinor } from '@/lib/site';

const TERMINAL = ['SUCCESSFUL', 'FAILED', 'CANCELLED', 'EXPIRED', 'REVERSED', 'RECONCILIATION_REQUIRED'];

/**
 * M-Pesa STK Push flow. The UI only ever shows "confirmed" when the server reports SUCCESSFUL, which happens solely
 * after a verified Daraja callback (or admin reconciliation). One idempotency key per attempt: double clicks and
 * network retries reuse it, so the customer can never receive two prompts for one attempt.
 */
export function MpesaPay({ open, onClose, purpose, propertyId, viewingId, amountMinor, onDone }: {
  open: boolean; onClose: () => void; purpose: 'VIEWING_DEPOSIT' | 'RESERVATION_DEPOSIT'; propertyId: string; viewingId?: string; amountMinor: number; onDone?: (p: PaymentStatusView) => void;
}) {
  const { api, me } = useSession();
  const [phone, setPhone] = useState(me?.profile.phone ?? '');
  const [payment, setPayment] = useState<PaymentStatusView | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const keyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) { setPayment(null); setError(null); keyRef.current = null; }
  }, [open]);

  useEffect(() => {
    if (!payment || TERMINAL.includes(payment.status)) {
      if (payment) onDone?.(payment);
      return;
    }
    const t = setTimeout(() => { api.payments.status(payment.paymentId).then(setPayment).catch(() => undefined); }, 3000);
    return () => clearTimeout(t);
  }, [payment, api, onDone]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    keyRef.current ??= crypto.randomUUID();
    setBusy(true); setErrors({}); setError(null);
    try {
      setPayment(await api.payments.initiate({ purpose, propertyId, viewingId, phone, idempotencyKey: keyRef.current }));
    } catch (err) {
      setErrors(fieldErrorsOf(err)); setError(errorMessage(err));
    } finally { setBusy(false); }
  }

  const s = payment?.status;
  return (
    <Modal open={open} onClose={onClose} title="Pay with M-Pesa">
      {!payment ? (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <p>Amount: <strong>{fmtMoneyMinor(amountMinor)}</strong></p>
          <Field label="M-Pesa phone number" hint="You'll get a prompt on this phone to enter your PIN" error={errors.phone}>{(p) => <Input {...p} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />}</Field>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <Button type="submit" className="w-full" loading={busy}>Send M-Pesa prompt</Button>
          <p className="text-xs text-muted">Dwell East never asks for your M-Pesa PIN.</p>
        </form>
      ) : (
        <div role="status" aria-live="polite" className="space-y-3 text-center">
          {(s === 'INITIATED' || s === 'PENDING') && <><div className="mx-auto size-10 animate-spin rounded-full border-4 border-mint border-t-primary" aria-hidden /><p className="font-semibold">Check your phone and enter your M-Pesa PIN.</p><p className="text-sm text-muted">Waiting for confirmation from M-Pesa…</p></>}
          {s === 'SUCCESSFUL' && <><p className="text-2xl font-bold text-success">Payment confirmed</p><p>M-Pesa receipt <strong>{payment.mpesaReceiptNumber}</strong></p></>}
          {s === 'CANCELLED' && <p className="font-semibold">The payment was cancelled on your phone. No money was taken.</p>}
          {(s === 'FAILED' || s === 'EXPIRED') && <p className="font-semibold text-danger">{payment.failureReason ?? 'The payment did not complete.'} No money was taken.</p>}
          {s === 'RECONCILIATION_REQUIRED' && <p className="font-semibold">We couldn&apos;t confirm this payment automatically. Our team will check it with M-Pesa and update you — please don&apos;t pay again.</p>}
          {s && TERMINAL.includes(s) && <Button variant="secondary" onClick={onClose}>Close</Button>}
        </div>
      )}
    </Modal>
  );
}
