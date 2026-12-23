'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { CustomerViewing } from '@dwell-east/contracts';
import { DataState, PageHeader } from '@/components/layout/portal';
import { MpesaPay } from '@/components/payments/mpesa-pay';
import { Badge, Button, EmptyState, Field, Modal, Textarea, useToast } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime, humanise, VIEWING_STATUS_TONE } from '@/lib/site';
import type { ViewingActionBody } from '@dwell-east/validation';

const STATUS_TEXT: Record<string, string> = { REQUESTED: 'Awaiting agent', CONFIRMED: 'Confirmed', RESCHEDULE_PROPOSED: 'New time proposed', COMPLETED: 'Completed', NO_SHOW: 'Missed', CANCELLED: 'Cancelled', DECLINED: 'Declined' };

export default function ViewingsPage() {
  const { api } = useSession();
  const toast = useToast();
  const state = useApi(() => api.me.viewings(), [api]);
  const config = useApi(() => api.request<{ enabled: boolean; viewingDepositMinor: number | null }>('GET', '/api/v1/payments/config'), [api]);
  const [cancelling, setCancelling] = useState<CustomerViewing | null>(null);
  const [paying, setPaying] = useState<CustomerViewing | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  async function act(v: CustomerViewing, body: ViewingActionBody, msg: string) {
    setBusy(true);
    try {
      await api.viewings.action(v.id, body);
      toast(msg, 'success');
      setCancelling(null);
      await state.reload();
    } catch (e) { toast(errorMessage(e), 'error'); } finally { setBusy(false); }
  }

  const deposit = config.data?.enabled && config.data.viewingDepositMinor ? config.data.viewingDepositMinor : null;
  return (
    <>
      <PageHeader title="Viewings" subtitle="Requests, confirmations and past visits." />
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No viewings yet" body="Request a viewing from any listing and track it here." action={<Link href="/properties" className="rounded-full bg-primary px-5 py-2.5 font-semibold text-on-primary">Find a home</Link>} />)}>
        {(d) => (
          <ul className="space-y-3">
            {d.map((v) => {
              const future = new Date(v.startsAt) > new Date();
              return (
                <li key={v.id} className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      {v.property ? <Link href={`/property/${v.property.slug}`} className="font-semibold hover:underline">{v.property.title}</Link> : <p className="font-semibold">Property</p>}
                      <p className="text-sm text-muted">{fmtDateTime(v.startsAt)}</p>
                      {v.outcome && <p className="mt-1 text-sm">Outcome: {humanise(v.outcome)}</p>}
                    </div>
                    <Badge tone={VIEWING_STATUS_TONE[v.status]}>{STATUS_TEXT[v.status]}</Badge>
                  </div>
                  {future && ['REQUESTED', 'CONFIRMED', 'RESCHEDULE_PROPOSED'].includes(v.status) && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {v.status === 'RESCHEDULE_PROPOSED' && <Button size="sm" loading={busy} onClick={() => act(v, { action: 'CONFIRM' }, 'New time accepted')}>Accept new time</Button>}
                      {deposit && ['REQUESTED', 'CONFIRMED'].includes(v.status) && <Button size="sm" variant="secondary" onClick={() => setPaying(v)}>Pay viewing deposit</Button>}
                      <Button size="sm" variant="ghost" onClick={() => { setReason(''); setCancelling(v); }}>Cancel viewing</Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </DataState>
      <Modal open={!!cancelling} onClose={() => setCancelling(null)} title="Cancel this viewing?">
        <Field label="Reason" hint="Helps the agent plan their day">{(p) => <Textarea {...p} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setCancelling(null)}>Keep it</Button>
          <Button variant="danger" loading={busy} disabled={reason.trim().length < 3} onClick={() => cancelling && act(cancelling, { action: 'CANCEL', reason }, 'Viewing cancelled')}>Cancel viewing</Button>
        </div>
      </Modal>
      {paying && deposit && (
        <MpesaPay open onClose={() => setPaying(null)} purpose="VIEWING_DEPOSIT" propertyId={paying.propertyId} viewingId={paying.id} amountMinor={deposit} />
      )}
    </>
  );
}
