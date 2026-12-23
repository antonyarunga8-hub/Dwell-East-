'use client';

import Image from 'next/image';
import { useState } from 'react';
import type { Property } from '@dwell-east/domain';
import { AMENITY_LABELS } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, EmptyState, Field, Modal, Select, Textarea, useToast } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime, humanise, priceLabel } from '@/lib/site';

export default function ModerationPage() {
  const { api } = useSession();
  const toast = useToast();
  const state = useApi(() => api.request<Property[]>('GET', '/api/v1/admin/properties'), [api]);
  const [open, setOpen] = useState<Property | null>(null);
  const [decision, setDecision] = useState<'APPROVE' | 'REJECT'>('APPROVE');
  const [reason, setReason] = useState('');
  const [verification, setVerification] = useState('UNCHANGED');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function decide() {
    if (!open) return;
    setBusy(true);
    try {
      await api.request('POST', `/api/v1/admin/properties/${open.id}/moderation`, { decision, reason: reason || undefined, verification, evidenceNote: verification === 'UNCHANGED' ? undefined : evidenceNote });
      toast(decision === 'APPROVE' ? 'Listing approved and published' : 'Listing returned to the agent', 'success');
      setOpen(null);
      await state.reload();
    } catch (e) { toast(errorMessage(e), 'error'); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Listing review" subtitle="Oldest first. Check photos are genuine, details are plausible and the agent is authorised to market the property." />
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="Queue is clear" body="No listings are waiting for review." />)}>
        {(d) => (
          <ul className="space-y-3">
            {d.map((p) => (
              <li key={p.id} className="card grid gap-4 p-4 md:grid-cols-[160px_1fr_auto] md:items-center">
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-line">{p.media[0] && <Image src={p.media[0].url} alt={p.media[0].alt} fill sizes="160px" className="object-cover" unoptimized />}</div>
                <div>
                  <p className="font-semibold">{p.title}</p>
                  <p className="text-sm text-muted">{p.reference} · {p.locationLabel} · {priceLabel(p)} · {p.media.length} photos</p>
                  <p className="text-xs text-muted">Submitted {fmtDateTime(p.updatedAt)}</p>
                </div>
                <Button size="sm" onClick={() => { setOpen(p); setDecision('APPROVE'); setReason(''); setVerification('UNCHANGED'); }}>Review</Button>
              </li>
            ))}
          </ul>
        )}
      </DataState>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ''} wide>
        {open && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-2">{open.media.map((m) => <div key={m.id} className="relative aspect-[4/3] overflow-hidden rounded-lg bg-line"><Image src={m.url} alt={m.alt} fill sizes="240px" className="object-cover" unoptimized /></div>)}</div>
            <div className="flex flex-wrap gap-2 text-sm"><Badge>{humanise(open.listingType)}</Badge><Badge>{humanise(open.propertyType)}</Badge><Badge>{open.bedrooms} bed</Badge><Badge>{open.bathrooms} bath</Badge><Badge>{humanise(open.furnishing)}</Badge><Badge tone="mint">{priceLabel(open)}</Badge></div>
            <p className="whitespace-pre-line text-sm">{open.description}</p>
            <p className="text-sm text-muted">Amenities: {open.amenities.map((a) => AMENITY_LABELS[a]).join(', ') || 'none'} · Estate: {open.estate ?? '—'} · Address: {open.addressLine ?? '—'}</p>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Decision">{(p) => <Select {...p} value={decision} onChange={(e) => setDecision(e.target.value as 'APPROVE' | 'REJECT')}><option value="APPROVE">Approve & publish</option><option value="REJECT">Reject (return to agent)</option></Select>}</Field>
              <Field label="Verification" hint="Only mark verified if ownership/authority evidence was checked">{(p) => <Select {...p} value={verification} onChange={(e) => setVerification(e.target.value)}><option value="UNCHANGED">Leave unchanged</option><option value="VERIFIED">Evidence checked — verified</option><option value="VERIFICATION_FAILED">Evidence insufficient</option></Select>}</Field>
            </div>
            {verification !== 'UNCHANGED' && (
              <Field label="Evidence checked (internal, kept in the verification record)" hint="e.g. title deed no. / mandate letter seen, ID matched, site visit date — at least 20 characters">{(p) => <Textarea {...p} rows={2} value={evidenceNote} onChange={(e) => setEvidenceNote(e.target.value)} />}</Field>
            )}
            <Field label={decision === 'REJECT' ? 'Reason (sent to the agent)' : 'Note (optional)'}>{(p) => <Textarea {...p} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(null)}>Cancel</Button><Button variant={decision === 'REJECT' ? 'danger' : 'primary'} loading={busy} disabled={(decision === 'REJECT' && reason.trim().length < 5) || (verification !== 'UNCHANGED' && evidenceNote.trim().length < 20)} onClick={decide}>{decision === 'APPROVE' ? 'Approve' : 'Reject'}</Button></div>
          </div>
        )}
      </Modal>
    </>
  );
}
