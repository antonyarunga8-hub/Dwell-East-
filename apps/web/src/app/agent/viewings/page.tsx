'use client';

import { useMemo, useState } from 'react';
import type { Viewing } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, EmptyState, Field, Input, Modal, Select, Tabs, Textarea, useToast } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDate, humanise, VIEWING_STATUS_TONE } from '@/lib/site';
import type { ViewingActionBody } from '@dwell-east/validation';

type Dialog = { kind: 'DECLINE' | 'CANCEL' | 'PROPOSE_RESCHEDULE' | 'COMPLETE'; v: Viewing } | null;
const time = (iso: string) => new Intl.DateTimeFormat('en-KE', { timeStyle: 'short', timeZone: 'Africa/Nairobi' }).format(new Date(iso));
const dayKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date(iso));

export default function AgentViewingsPage() {
  const { api, can } = useSession();
  const toast = useToast();
  const [scope, setScope] = useState<'own' | 'agency'>('own');
  const state = useApi(() => api.request<Viewing[]>('GET', '/api/v1/viewings', undefined, { scope }), [api, scope]);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [text, setText] = useState('');
  const [when, setWhen] = useState('');
  const [outcome, setOutcome] = useState('INTERESTED');
  const [busy, setBusy] = useState(false);

  const days = useMemo(() => {
    const m = new Map<string, Viewing[]>();
    for (const v of state.data ?? []) m.set(dayKey(v.startsAt), [...(m.get(dayKey(v.startsAt)) ?? []), v]);
    return [...m.entries()];
  }, [state.data]);

  async function act(v: Viewing, body: ViewingActionBody, ok: string) {
    setBusy(true);
    try { await api.viewings.action(v.id, body); toast(ok, 'success'); setDialog(null); await state.reload(); } catch (e) { toast(errorMessage(e), 'error'); } finally { setBusy(false); }
  }
  function submitDialog() {
    if (!dialog) return;
    const { kind, v } = dialog;
    if (kind === 'DECLINE' || kind === 'CANCEL') return act(v, { action: kind, reason: text }, kind === 'DECLINE' ? 'Viewing declined' : 'Viewing cancelled');
    if (kind === 'PROPOSE_RESCHEDULE') return act(v, { action: kind, startsAt: new Date(when).toISOString() }, 'New time sent to the customer');
    return act(v, { action: 'COMPLETE', outcome: outcome as Extract<ViewingActionBody, { action: 'COMPLETE' }>['outcome'], notes: text || undefined }, 'Outcome recorded — a follow-up task was created');
  }

  return (
    <>
      <PageHeader title="Viewings" subtitle="Times shown in Nairobi time. Slots are 45 minutes and can't be double-booked." actions={can('viewing:manage:agency') && <Tabs value={scope} onChange={setScope} items={[{ value: 'own', label: 'Mine' }, { value: 'agency', label: 'Agency' }]} />} />
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No viewings" body="Viewing requests from customers will appear here." />)}>
        {() => (
          <div className="space-y-8">
            {days.map(([day, vs]) => (
              <section key={day}>
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">{fmtDate(vs[0]!.startsAt)}</h2>
                <ul className="space-y-2">
                  {vs.map((v) => {
                    const started = new Date(v.startsAt) <= new Date();
                    return (
                      <li key={v.id} className="card grid gap-3 p-4 md:grid-cols-[90px_1fr_auto] md:items-center">
                        <p className="text-lg font-bold">{time(v.startsAt)}</p>
                        <div>
                          <p className="font-semibold">{v.customerName}</p>
                          <p className="text-sm text-muted">{v.customerPhone ? `+${v.customerPhone}` : v.customerEmail}</p>
                          {v.outcome && <p className="text-sm">Outcome: {humanise(v.outcome)}</p>}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 md:justify-end">
                          <Badge tone={VIEWING_STATUS_TONE[v.status]}>{humanise(v.status)}</Badge>
                          {v.status === 'REQUESTED' && <><Button size="sm" loading={busy} onClick={() => act(v, { action: 'CONFIRM' }, 'Viewing confirmed')}>Confirm</Button><Button size="sm" variant="ghost" onClick={() => { setText(''); setDialog({ kind: 'DECLINE', v }); }}>Decline</Button></>}
                          {['REQUESTED', 'CONFIRMED'].includes(v.status) && !started && <Button size="sm" variant="secondary" onClick={() => { setWhen(''); setDialog({ kind: 'PROPOSE_RESCHEDULE', v }); }}>Propose new time</Button>}
                          {v.status === 'CONFIRMED' && started && <><Button size="sm" onClick={() => { setText(''); setDialog({ kind: 'COMPLETE', v }); }}>Record outcome</Button><Button size="sm" variant="ghost" loading={busy} onClick={() => act(v, { action: 'NO_SHOW' }, 'Marked as no-show')}>No-show</Button></>}
                          {v.status === 'CONFIRMED' && !started && <Button size="sm" variant="ghost" onClick={() => { setText(''); setDialog({ kind: 'CANCEL', v }); }}>Cancel</Button>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </DataState>
      <Modal open={!!dialog} onClose={() => setDialog(null)} title={dialog ? { DECLINE: 'Decline viewing', CANCEL: 'Cancel viewing', PROPOSE_RESCHEDULE: 'Propose a new time', COMPLETE: 'Record viewing outcome' }[dialog.kind] : ''}>
        <div className="space-y-3">
          {dialog?.kind === 'PROPOSE_RESCHEDULE' && <Field label="New time" hint="Quarter-hour, 08:00–18:00, at least 2 hours ahead">{(p) => <Input {...p} type="datetime-local" step={900} value={when} onChange={(e) => setWhen(e.target.value)} />}</Field>}
          {dialog?.kind === 'COMPLETE' && <Field label="Outcome">{(p) => <Select {...p} value={outcome} onChange={(e) => setOutcome(e.target.value)}><option value="INTERESTED">Interested</option><option value="NEEDS_FOLLOW_UP">Needs follow-up</option><option value="NOT_INTERESTED">Not interested</option></Select>}</Field>}
          {dialog && dialog.kind !== 'PROPOSE_RESCHEDULE' && <Field label={dialog.kind === 'COMPLETE' ? 'Notes (internal)' : 'Reason (shared with customer)'}>{(p) => <Textarea {...p} value={text} onChange={(e) => setText(e.target.value)} />}</Field>}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDialog(null)}>Back</Button>
          <Button loading={busy} disabled={(dialog?.kind === 'DECLINE' || dialog?.kind === 'CANCEL') ? text.trim().length < 3 : dialog?.kind === 'PROPOSE_RESCHEDULE' ? !when : false} onClick={submitDialog}>Save</Button>
        </div>
      </Modal>
    </>
  );
}
