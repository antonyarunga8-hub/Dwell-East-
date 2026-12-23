'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { PROPERTY_TRANSITIONS, type Property, type PropertyStatus, type PropertyStatusHistory } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { ListingForm } from '@/components/agent/listing-form';
import { Badge, Button, Field, Modal, Textarea, useToast } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime, humanise, PROPERTY_STATUS_TONE } from '@/lib/site';

/** Statuses an agent can move to directly; approval/rejection is a moderation action (server-enforced). */
const AGENT_TARGETS: PropertyStatus[] = ['PENDING_REVIEW', 'DRAFT', 'RESERVED', 'RENTED', 'SOLD', 'UNAVAILABLE', 'AVAILABLE', 'ARCHIVED'];
const ACTION_LABEL: Partial<Record<PropertyStatus, string>> = { PENDING_REVIEW: 'Submit for review', DRAFT: 'Back to draft', RESERVED: 'Mark reserved', RENTED: 'Mark rented', SOLD: 'Mark sold', UNAVAILABLE: 'Mark unavailable', AVAILABLE: 'Mark available again', ARCHIVED: 'Archive' };

export default function ListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { api } = useSession();
  const toast = useToast();
  const state = useApi(() => api.request<{ property: Property; history: PropertyStatusHistory[] }>('GET', `/api/v1/properties/${id}`, undefined, { edit: '1' }), [api, id]);
  const [target, setTarget] = useState<PropertyStatus | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function change() {
    if (!target) return;
    setBusy(true);
    try {
      await api.request('POST', `/api/v1/properties/${id}/status`, { to: target, note: note || undefined });
      toast('Status updated', 'success');
      setTarget(null);
      await state.reload();
    } catch (e) { toast(errorMessage(e), 'error'); } finally { setBusy(false); }
  }

  return (
    <DataState state={state}>
      {({ property: p, history }) => {
        const options = PROPERTY_TRANSITIONS[p.status].filter((s) => AGENT_TARGETS.includes(s) && !(p.status === 'PENDING_REVIEW' && s === 'AVAILABLE'));
        return (
          <>
            <PageHeader
              title={p.title}
              subtitle={<>{p.reference} · <Link className="underline" href="/agent/listings">All listings</Link>{['AVAILABLE', 'RESERVED', 'RENTED', 'SOLD', 'UNAVAILABLE'].includes(p.status) && <> · <Link className="underline" href={`/property/${p.slug}`}>View public page</Link></>}</>}
              actions={<Badge tone={PROPERTY_STATUS_TONE[p.status]}>{humanise(p.status)}</Badge>}
            />
            {p.status === 'REJECTED' && p.rejectionReason && <p role="alert" className="mb-6 rounded-2xl border border-danger/30 bg-danger/5 p-4"><strong>Not approved:</strong> {p.rejectionReason}</p>}
            {options.length > 0 && (
              <div className="mb-8 flex flex-wrap gap-2">
                {options.map((s) => <Button key={s} size="sm" variant={s === 'ARCHIVED' ? 'ghost' : 'secondary'} onClick={() => { setNote(''); setTarget(s); }}>{ACTION_LABEL[s] ?? humanise(s)}</Button>)}
              </div>
            )}
            {p.status !== 'ARCHIVED' && p.status !== 'SOLD' ? <ListingForm property={p} /> : <p className="text-muted">This listing is closed and can no longer be edited.</p>}
            <section className="card mt-8 p-6">
              <h2 className="text-lg font-bold">Status history</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {history.map((h) => <li key={h.id}>{fmtDateTime(h.at)} — {h.from ? `${humanise(h.from)} → ` : ''}{humanise(h.to)}{h.note ? ` · ${h.note}` : ''}</li>)}
              </ul>
            </section>
            <Modal open={!!target} onClose={() => setTarget(null)} title={target ? (ACTION_LABEL[target] ?? humanise(target)) : ''}>
              <Field label="Note (optional, kept in history)">{(pp) => <Textarea {...pp} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
              <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setTarget(null)}>Cancel</Button><Button loading={busy} onClick={change}>Confirm</Button></div>
            </Modal>
          </>
        );
      }}
    </DataState>
  );
}
