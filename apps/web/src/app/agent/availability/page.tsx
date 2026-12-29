'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import type { AgentTimeOff } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Button, EmptyState, Field, Input } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDateTime } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

export default function AvailabilityPage() {
  const { api } = useSession();
  const state = useApi(() => api.request<AgentTimeOff[]>('GET', '/api/v1/agent/time-off'), [api]);
  const { run, busy, errors } = useRun();
  const [f, setF] = useState({ from: '', to: '', reason: '' });
  const [affected, setAffected] = useState(0);
  async function add(e: FormEvent) {
    e.preventDefault();
    const ok = await run(async () => {
      const r = await api.request<{ affectedViewings: number }>('POST', '/api/v1/agent/time-off', { startsAt: `${f.from}:00+03:00`, endsAt: `${f.to}:00+03:00`, reason: f.reason || undefined });
      setAffected(r.affectedViewings);
    }, 'Time off added');
    if (ok) { setF({ from: '', to: '', reason: '' }); await state.reload(); }
  }
  return (
    <>
      <PageHeader title="Time off" subtitle="Customers cannot book viewings with you during these times." />
      {affected > 0 && <p role="alert" className="mb-5 rounded-2xl border border-danger/40 p-4 text-sm">You already have {affected} {affected === 1 ? 'viewing' : 'viewings'} booked in that time. They are still on. <Link href="/agent/viewings" className="font-semibold underline">Move or cancel them</Link>.</p>}
      <form onSubmit={add} className="card mb-6 grid gap-4 p-5 md:grid-cols-3" noValidate>
        <Field label="From (Nairobi time)" error={errors.startsAt}>{(p) => <Input {...p} type="datetime-local" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />}</Field>
        <Field label="Until" error={errors.endsAt}>{(p) => <Input {...p} type="datetime-local" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />}</Field>
        <Field label="Reason (optional, private)">{(p) => <Input {...p} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />}</Field>
        <div className="md:col-span-3"><Button type="submit" loading={busy} disabled={!f.from || !f.to}>Add time off</Button></div>
      </form>
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No time off planned" body="Customers can book any free time between 08:00 and 18:00." />)}>
        {(d) => <ul className="space-y-2">{d.map((t) => <li key={t.id} className="card flex flex-wrap items-center justify-between gap-3 p-4"><span><span className="block font-semibold">{fmtDateTime(t.startsAt)} to {fmtDateTime(t.endsAt)}</span>{t.reason && <span className="text-sm text-muted">{t.reason}</span>}</span><Button size="sm" variant="ghost" disabled={busy} onClick={async () => { if (await run(() => api.request('DELETE', `/api/v1/agent/time-off/${t.id}`), 'Time off removed')) await state.reload(); }}>Remove</Button></li>)}</ul>}
      </DataState>
    </>
  );
}
