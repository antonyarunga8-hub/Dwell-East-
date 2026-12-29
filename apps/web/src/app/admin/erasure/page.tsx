'use client';

import { useState } from 'react';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Button, EmptyState, Field, Input, Modal, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDate } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

type Request = { uid: string; email: string; name: string; requestedAt: string; blockers: string[] };

export default function ErasurePage() {
  const { api, me } = useSession();
  const state = useApi(() => api.request<Request[]>('GET', '/api/v1/admin/erasure'), [api]);
  const { run, busy } = useRun();
  const [open, setOpen] = useState<{ kind: 'ERASE' | 'DECLINE'; r: Request } | null>(null);
  const [text, setText] = useState('');
  async function decide() {
    if (!open) return;
    const body = open.kind === 'ERASE' ? { decision: 'ERASE' } : { decision: 'DECLINE', reason: text };
    if (await run(() => api.request('POST', `/api/v1/admin/erasure/${open.r.uid}`, body), open.kind === 'ERASE' ? 'Personal data erased' : 'Request declined')) { setOpen(null); await state.reload(); }
  }
  return (
    <>
      <PageHeader title="Deletion requests" subtitle="People who asked us to delete their account. Confirm it is really them before you erase anything." />
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No open requests" body="Requests made in account settings appear here." />)}>
        {(d) => <ul className="space-y-3">{d.map((r) => <li key={r.uid} className="card flex flex-wrap items-start justify-between gap-4 p-5"><div><p className="font-semibold">{r.name}</p><p className="text-sm text-muted">{r.email} · asked {fmtDate(r.requestedAt)}</p>{r.blockers.length > 0 && <ul className="mt-2 list-disc pl-5 text-sm text-danger">{r.blockers.map((b) => <li key={b}>{b}</li>)}</ul>}</div>
          {r.uid === me?.profile.uid ? <p className="text-sm text-muted">Another administrator must handle your request</p> : <div className="flex gap-2"><Button size="sm" variant="danger" disabled={r.blockers.length > 0} onClick={() => { setText(''); setOpen({ kind: 'ERASE', r }); }}>Erase data</Button><Button size="sm" variant="ghost" onClick={() => { setText(''); setOpen({ kind: 'DECLINE', r }); }}>Decline</Button></div>}</li>)}</ul>}
      </DataState>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.kind === 'ERASE' ? 'Erase this person’s data?' : 'Decline this request'}>
        {open?.kind === 'ERASE' ? <div className="space-y-4"><p>This removes their profile, contact details, saved homes and searches, and strips their name from enquiries, leads and viewings. Payment records stay, as the law requires. <strong>It cannot be undone.</strong></p><Field label={`Type ${open.r.email} to confirm`}>{(p) => <Input {...p} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />}</Field></div>
          : <Field label="Reason (kept in the audit log)">{(p) => <Textarea {...p} value={text} onChange={(e) => setText(e.target.value)} />}</Field>}
        <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(null)}>Cancel</Button><Button variant={open?.kind === 'ERASE' ? 'danger' : 'primary'} loading={busy} disabled={open?.kind === 'ERASE' ? text.trim().toLowerCase() !== open.r.email.toLowerCase() : text.trim().length < 5} onClick={decide}>{open?.kind === 'ERASE' ? 'Erase permanently' : 'Decline request'}</Button></div>
      </Modal>
    </>
  );
}
