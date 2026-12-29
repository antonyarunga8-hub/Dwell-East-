'use client';

import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, EmptyState } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime, fmtMoneyMinor, humanise, PAYMENT_STATUS_TONE } from '@/lib/site';

export default function PaymentsPage() {
  const { api } = useSession();
  const state = useApi(() => api.me.payments(), [api]);
  return (
    <>
      <PageHeader title="Payments" subtitle="M-Pesa payments you've made through Dwell East. Status comes directly from M-Pesa confirmations." />
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No payments" body="You haven't made any payments through Dwell East." />)}>
        {(d) => (
          <div role="region" aria-label="Payments table" tabIndex={0} className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-muted"><tr><th className="p-4">Date</th><th className="p-4">For</th><th className="p-4">Amount</th><th className="p-4">Status</th><th className="p-4">M-Pesa receipt</th></tr></thead>
              <tbody>
                {d.map((p) => (
                  <tr key={p.paymentId} className="border-b border-line/60 last:border-0">
                    <td className="p-4">{fmtDateTime(p.initiatedAt)}</td>
                    <td className="p-4">{humanise(p.purpose)}</td>
                    <td className="p-4 font-semibold">{fmtMoneyMinor(p.amountMinor)}</td>
                    <td className="p-4"><Badge tone={PAYMENT_STATUS_TONE[p.status]}>{p.status === 'RECONCILIATION_REQUIRED' ? 'Being checked' : humanise(p.status)}</Badge>{p.failureReason && <p className="mt-1 text-xs text-muted">{p.failureReason}</p>}</td>
                    <td className="p-4 font-mono">{p.mpesaReceiptNumber ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DataState>
    </>
  );
}
