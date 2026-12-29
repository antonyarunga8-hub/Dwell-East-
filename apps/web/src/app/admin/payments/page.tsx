'use client';

import { useState } from 'react';
import { PAYMENT_STATUSES, type Payment, type PaymentEvent } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, EmptyState, Field, Input, Modal, Select, Textarea, useToast } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime, fmtMoneyMinor, humanise, PAYMENT_STATUS_TONE } from '@/lib/site';

export default function AdminPaymentsPage() {
  const { api, can } = useSession();
  const toast = useToast();
  const [status, setStatus] = useState<string>('');
  const state = useApi(() => api.request<Payment[]>('GET', '/api/v1/admin/payments', undefined, { status: status || undefined }), [api, status]);
  const [detail, setDetail] = useState<(Payment & { events: PaymentEvent[] }) | null>(null);
  const [rec, setRec] = useState({ resolution: 'SUCCESSFUL', receipt: '', note: '' });
  const [busy, setBusy] = useState(false);

  async function openDetail(id: string) {
    try { setDetail(await api.request<Payment & { events: PaymentEvent[] }>('GET', `/api/v1/payments/${id}`)); setRec({ resolution: 'SUCCESSFUL', receipt: '', note: '' }); }
    catch (e) { toast(errorMessage(e), 'error'); }
  }
  async function reconcile() {
    if (!detail) return;
    setBusy(true);
    try {
      await api.request('POST', `/api/v1/admin/payments/${detail.paymentId}/reconcile`, { resolution: rec.resolution, receipt: rec.receipt || undefined, note: rec.note });
      toast('Payment reconciled', 'success');
      setDetail(null);
      await state.reload();
    } catch (e) { toast(errorMessage(e), 'error'); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Payments" subtitle="M-Pesa payments. Status changes only from verified Daraja callbacks or documented reconciliation." actions={
        <Select aria-label="Filter by status" className="w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</Select>
      } />
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No payments" body="Payments will appear once M-Pesa is enabled and customers pay." />)}>
        {(d) => (
          <div role="region" aria-label="Payments table" tabIndex={0} className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-muted"><tr><th className="p-3">Initiated</th><th className="p-3">Payment ID</th><th className="p-3">Purpose</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="p-3">Receipt</th><th className="p-3">Env</th><th className="p-3" /></tr></thead>
              <tbody>
                {d.map((p) => (
                  <tr key={p.paymentId} className="border-b border-line/60 last:border-0">
                    <td className="p-3">{fmtDateTime(p.initiatedAt)}</td>
                    <td className="p-3 font-mono text-xs">{p.paymentId}</td>
                    <td className="p-3">{humanise(p.purpose)}</td>
                    <td className="p-3 font-semibold">{fmtMoneyMinor(p.amountMinor)}</td>
                    <td className="p-3"><Badge tone={PAYMENT_STATUS_TONE[p.status]}>{humanise(p.status)}</Badge></td>
                    <td className="p-3 font-mono">{p.mpesaReceiptNumber ?? '—'}</td>
                    <td className="p-3">{p.providerEnv === 'sandbox' ? <Badge tone="orange">Sandbox</Badge> : p.providerEnv}</td>
                    <td className="p-3"><Button size="sm" variant="ghost" onClick={() => openDetail(p.paymentId)}>Details</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DataState>
      <Modal open={!!detail} onClose={() => setDetail(null)} title="Payment details" wide>
        {detail && (
          <div className="space-y-5 text-sm">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2">
              <dt className="text-muted">Payment ID</dt><dd className="font-mono">{detail.paymentId}</dd>
              <dt className="text-muted">Idempotency key</dt><dd className="font-mono">{detail.idempotencyKey}</dd>
              <dt className="text-muted">CheckoutRequestID</dt><dd className="font-mono">{detail.checkoutRequestId ?? '—'}</dd>
              <dt className="text-muted">MpesaReceiptNumber</dt><dd className="font-mono">{detail.mpesaReceiptNumber ?? '—'}</dd>
              <dt className="text-muted">Phone</dt><dd>{detail.msisdn}</dd>
              <dt className="text-muted">Status</dt><dd><Badge tone={PAYMENT_STATUS_TONE[detail.status]}>{humanise(detail.status)}</Badge></dd>
            </dl>
            <section>
              <h3 className="font-bold">Event history (immutable)</h3>
              <ol className="mt-2 space-y-1">{detail.events.map((e) => <li key={e.id}><span className="text-muted">{fmtDateTime(e.at)}</span> — {humanise(e.type)}{e.from || e.to ? ` (${e.from ?? '∅'} → ${e.to ?? '∅'})` : ''}</li>)}</ol>
            </section>
            {can('payment:reconcile') && ['RECONCILIATION_REQUIRED', 'PENDING', 'EXPIRED', 'SUCCESSFUL'].includes(detail.status) && (
              <section className="space-y-3 rounded-2xl border border-warning/50 p-4">
                <h3 className="font-bold">Reconcile</h3>
                <p className="text-muted">Only record an outcome you have confirmed in the M-Pesa portal or via transaction status query. This is audited.</p>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Outcome">{(p) => <Select {...p} value={rec.resolution} onChange={(e) => setRec({ ...rec, resolution: e.target.value })}><option value="SUCCESSFUL">Confirmed paid</option><option value="FAILED">Confirmed not paid</option><option value="REVERSED">Reversed</option></Select>}</Field>
                  <Field label="M-Pesa receipt (required if paid)">{(p) => <Input {...p} value={rec.receipt} onChange={(e) => setRec({ ...rec, receipt: e.target.value.toUpperCase() })} />}</Field>
                </div>
                <Field label="Evidence note">{(p) => <Textarea {...p} value={rec.note} onChange={(e) => setRec({ ...rec, note: e.target.value })} />}</Field>
                <Button loading={busy} disabled={rec.note.trim().length < 5} onClick={reconcile}>Record reconciliation</Button>
              </section>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
