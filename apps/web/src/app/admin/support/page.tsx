'use client';

import { useState } from 'react';
import type { SupportTicket } from '@dwell-east/domain';
import { Conversation } from '@/components/support/conversation';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, EmptyState, Textarea, useToast } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDate, humanise } from '@/lib/site';

type Ticket = SupportTicket & { notes?: { id: string; authorUid: string; body: string; at: string }[] };
const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
const TONE = { OPEN: 'orange', IN_PROGRESS: 'mint', RESOLVED: 'green', CLOSED: 'neutral' } as const;

export default function SupportPage() {
  const { api, me } = useSession();
  const toast = useToast();
  const [status, setStatus] = useState<(typeof STATUSES)[number] | ''>('OPEN');
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const tickets = useApi(() => api.request<Ticket[]>('GET', '/api/v1/support', undefined, status ? { status } : undefined), [api, status]);

  async function update(id: string, body: { status?: string; assignToMe?: boolean; note?: string }) {
    try { await api.request('PATCH', `/api/v1/support/${id}`, body); toast('Ticket updated', 'success'); setNote(''); await tickets.reload(); }
    catch (e) { toast(errorMessage(e), 'error'); }
  }

  return (
    <>
      <PageHeader title="Support" subtitle="Requests from the public support form. Privacy and fraud reports need prompt handling." />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {(['', ...STATUSES] as const).map((s) => (
          <button key={s || 'all'} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${status === s ? 'border-primary bg-primary text-on-primary' : 'border-line'}`}>{s ? humanise(s) : 'All'}</button>
        ))}
      </div>
      <DataState state={tickets} empty={(d) => (d.length ? null : <EmptyState title="No tickets" body="Nothing in this queue right now." />)}>
        {(d) => (
          <ul className="space-y-2">
            {d.map((t) => (
              <li key={t.id} className="card p-4">
                <button type="button" className="flex w-full flex-wrap items-start justify-between gap-3 text-left" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)}>
                  <div>
                    <p className="font-semibold">{t.subject}</p>
                    <p className="text-sm text-muted">{humanise(t.category)} · {t.email} · {fmtDate(t.createdAt)}{t.assigneeUid ? ` · assigned${t.assigneeUid === me?.profile.uid ? ' to you' : ''}` : ''}</p>
                  </div>
                  <span className="flex gap-2">{(t.category === 'PRIVACY' || t.category === 'FRAUD_REPORT') && <Badge tone="red">Priority</Badge>}<Badge tone={TONE[t.status]}>{humanise(t.status)}</Badge></span>
                </button>
                {open === t.id && (
                  <div className="mt-4 space-y-4 border-t border-line pt-4">
                    <p className="whitespace-pre-wrap text-sm">{t.message}</p>
                    <Conversation ticketId={t.id} replies={t.replies ?? []} closed={t.status === 'CLOSED'} staff onSent={tickets.reload} />
                    {(t.notes ?? []).length > 0 && (
                      <ul className="space-y-2 text-sm">{t.notes!.map((n) => <li key={n.id} className="rounded-xl bg-mint/40 p-3"><p>{n.body}</p><p className="mt-1 text-xs text-muted">{fmtDate(n.at)}</p></li>)}</ul>
                    )}
                    <Textarea aria-label="Internal note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Internal note (not sent to the customer)" />
                    <div className="flex flex-wrap gap-2">
                      {note.trim().length > 0 && <Button size="sm" variant="secondary" onClick={() => update(t.id, { note })}>Add note</Button>}
                      {!t.assigneeUid && <Button size="sm" variant="secondary" onClick={() => update(t.id, { assignToMe: true, status: t.status === 'OPEN' ? 'IN_PROGRESS' : undefined })}>Assign to me</Button>}
                      {t.status !== 'RESOLVED' && t.status !== 'CLOSED' && <Button size="sm" onClick={() => update(t.id, { status: 'RESOLVED' })}>Mark resolved</Button>}
                      {t.status !== 'CLOSED' && <Button size="sm" variant="ghost" onClick={() => update(t.id, { status: 'CLOSED' })}>Close</Button>}
                      {t.status === 'CLOSED' && <Button size="sm" variant="ghost" onClick={() => update(t.id, { status: 'OPEN' })}>Re-open</Button>}
                      <a className="inline-flex items-center rounded-full px-3 text-sm font-semibold text-primary underline" href={`mailto:${t.email}?subject=${encodeURIComponent(`Re: ${t.subject}`)}`}>Open in my email app</a>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </>
  );
}
