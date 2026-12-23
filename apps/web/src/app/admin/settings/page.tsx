'use client';

import { useEffect, useState } from 'react';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, Field, Input, Modal, useToast } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime, fmtMoneyMinor } from '@/lib/site';

type Settings = { viewingDepositMinor: number | null; reservationDepositMinor: number | null; approvedBy: string | null; approvedAt: string | null };
type Health = { env: string; store: string; integrations: Record<string, boolean> };

export default function SettingsPage() {
  const { api } = useSession();
  const toast = useToast();
  const state = useApi(() => api.request<Settings>('GET', '/api/v1/admin/settings/payments'), [api]);
  const health = useApi(() => fetch('/api/health').then((r) => r.json()).then((j: { data: Health }) => j.data), []);
  const [viewing, setViewing] = useState('');
  const [reservation, setReservation] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!state.data) return;
    setViewing(state.data.viewingDepositMinor ? String(state.data.viewingDepositMinor / 100) : '');
    setReservation(state.data.reservationDepositMinor ? String(state.data.reservationDepositMinor / 100) : '');
  }, [state.data]);
  const toMinor = (s: string) => (s.trim() ? Math.round(Number(s) * 100) : null);
  async function save() {
    setBusy(true);
    try { await api.request('PUT', '/api/v1/admin/settings/payments', { viewingDepositMinor: toMinor(viewing), reservationDepositMinor: toMinor(reservation) }); toast('Payment amounts saved', 'success'); setConfirm(false); await state.reload(); }
    catch (e) { toast(errorMessage(e), 'error'); } finally { setBusy(false); }
  }
  return (
    <>
      <PageHeader title="Settings" />
      <section className="card mb-8 p-6">
        <h2 className="text-xl font-bold">Integrations</h2>
        <p className="mt-1 text-sm text-muted">Configured from environment variables on the server. Secrets are never shown here.</p>
        <DataState state={health}>
          {(h) => (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              <li className="flex justify-between"><span>Environment</span><Badge>{h.env}</Badge></li>
              <li className="flex justify-between"><span>Data store</span><Badge tone={h.store === 'memory' ? 'orange' : 'green'}>{h.store}</Badge></li>
              {Object.entries(h.integrations).map(([k, v]) => <li key={k} className="flex justify-between"><span>{k}</span><Badge tone={v ? 'green' : 'neutral'}>{v ? 'Configured' : 'Not configured'}</Badge></li>)}
            </ul>
          )}
        </DataState>
      </section>
      <section className="card p-6">
        <h2 className="text-xl font-bold">M-Pesa deposit amounts</h2>
        <p className="mt-1 text-sm text-muted">No defaults. Payments stay disabled until a super admin records amounts approved by the business <em>and</em> PAYMENTS_ENABLED is set on the server. Leave blank to disable a deposit type.</p>
        <DataState state={state}>
          {(s) => (
            <div className="mt-4 space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Viewing deposit (KES)">{(p) => <Input {...p} type="number" min={1} value={viewing} onChange={(e) => setViewing(e.target.value)} />}</Field>
                <Field label="Reservation deposit (KES)">{(p) => <Input {...p} type="number" min={1} value={reservation} onChange={(e) => setReservation(e.target.value)} />}</Field>
              </div>
              {s.approvedAt && <p className="text-sm text-muted">Last approved {fmtDateTime(s.approvedAt)} by {s.approvedBy}</p>}
              <Button onClick={() => setConfirm(true)}>Save amounts</Button>
            </div>
          )}
        </DataState>
      </section>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Confirm payment amounts">
        <p>Customers will be asked to pay: viewing deposit <strong>{toMinor(viewing) ? fmtMoneyMinor(toMinor(viewing)!) : 'disabled'}</strong>, reservation deposit <strong>{toMinor(reservation) ? fmtMoneyMinor(toMinor(reservation)!) : 'disabled'}</strong>. Confirm these amounts have business approval. This change is audited.</p>
        <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button><Button loading={busy} onClick={save}>Confirm</Button></div>
      </Modal>
    </>
  );
}
