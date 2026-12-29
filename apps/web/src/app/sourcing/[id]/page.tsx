'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useRef, useState, type ReactNode } from 'react';
import {
  AMENITIES, AMENITY_LABELS, FURNISHING, SOURCING_CHECKS, SOURCING_CHECK_LABELS, SOURCING_DOCUMENT_KINDS, SOURCING_LOST_REASONS, SOURCING_TRANSITIONS, PROPERTY_TYPE_LABELS,
  type SourcingActivity, type SourcingCheckType, type SourcingDocument, type SourcingOpportunity, type SourcingStage,
} from '@dwell-east/domain';
import type { SourcingActionBody } from '@dwell-east/validation';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, Field, Input, Modal, Select, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDateTime, fmtMoneyMinor, humanise, SOURCING_STAGE_TONE } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

type Detail = { opportunity: SourcingOpportunity; activities: SourcingActivity[]; blockers: string[]; people: Record<string, string>; agents: { id: string; name: string; agencyId: string | null }[] };
type Act = (body: SourcingActionBody, ok: string) => Promise<boolean>;

const Card = ({ title, children }: { title: string; children: ReactNode }) => <section className="card p-5"><h2 className="mb-3 text-lg font-bold">{title}</h2>{children}</section>;
const moveLabel = (from: SourcingStage, to: SourcingStage) =>
  from === 'PENDING_APPROVAL' ? { APPROVED: 'Approve', REJECTED: 'Reject', NEGOTIATION: 'Return for more work' }[to as 'APPROVED'] ?? humanise(to)
    : to === 'PENDING_APPROVAL' ? 'Submit for approval' : to === 'LOST' ? 'Mark as lost' : from === 'REJECTED' || from === 'LOST' ? 'Re-open' : `Move to ${humanise(to).toLowerCase()}`;

export default function OpportunityPage() {
  const { id } = useParams<{ id: string }>();
  const { api, can } = useSession();
  const state = useApi(() => api.request<Detail>('GET', `/api/v1/sourcing/opportunities/${id}`), [api, id]);
  const { run, busy } = useRun();
  const act: Act = async (body, ok) => {
    const done = await run(() => api.request('POST', `/api/v1/sourcing/opportunities/${id}/actions`, body), ok);
    if (done) await state.reload();
    return done;
  };
  const [move, setMove] = useState<SourcingStage | null>(null);
  const [note, setNote] = useState('');
  const [lost, setLost] = useState<(typeof SOURCING_LOST_REASONS)[number]>('OWNER_DECLINED');
  const [converting, setConverting] = useState(false);

  return (
    <DataState state={state}>
      {({ opportunity: o, activities, blockers, people, agents }) => {
        const who = (uid: string | null) => (uid ? people[uid] ?? (uid === 'website' || uid === 'anonymous' ? 'Website form' : 'Former colleague') : '—');
        const deciding = o.stage === 'PENDING_APPROVAL';
        const moves = SOURCING_TRANSITIONS[o.stage].filter((s) => s !== 'CONVERTED' && (!deciding || can('sourcing:approve')));
        const open = !['PENDING_APPROVAL', 'APPROVED', 'CONVERTED', 'REJECTED', 'LOST'].includes(o.stage);
        return (
          <>
            <PageHeader title={`${[o.estate, o.unit].filter(Boolean).join(', ') || PROPERTY_TYPE_LABELS[o.propertyType]}, ${o.locationLabel}`} subtitle={<Link className="underline" href="/sourcing">All opportunities</Link>} actions={<Badge tone={SOURCING_STAGE_TONE[o.stage]}>{humanise(o.stage)}</Badge>} />
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="space-y-6">
                <section className="card p-5" aria-label="Next step">
                  <h2 className="text-lg font-bold">Next step</h2>
                  {open && blockers.length > 0 && <><p className="mt-2 text-sm text-muted">Needed before approval:</p><ul className="mt-1 list-disc pl-5 text-sm">{blockers.map((b) => <li key={b}>{b}</li>)}</ul></>}
                  {deciding && !can('sourcing:approve') && <p className="mt-2 text-sm text-muted">A sourcing manager who did not work on this home will decide.</p>}
                  {o.decisionNote && <p className="mt-2 text-sm">Decision note: {o.decisionNote}</p>}
                  {o.stage === 'CONVERTED' && <p className="mt-2 text-sm">The listing draft is with the agent. It still needs photos and our listing review.</p>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {o.stage === 'APPROVED' && can('sourcing:approve') && <Button size="sm" onClick={() => setConverting(true)}>Create the listing draft</Button>}
                    {moves.map((s) => <Button key={s} size="sm" variant={s === 'LOST' || s === 'REJECTED' ? 'ghost' : 'secondary'} disabled={busy || (s === 'PENDING_APPROVAL' && blockers.length > 0)} onClick={() => { setNote(''); setMove(s); }}>{moveLabel(o.stage, s)}</Button>)}
                  </div>
                </section>
                <Checks o={o} act={act} busy={busy} who={who} />
                <Documents o={o} reload={state.reload} who={who} />
                <LogActivity act={act} busy={busy} />
                <Card title="History">
                  <ol className="space-y-4">{activities.map((a) => <li key={a.id} className="border-l-2 border-mint pl-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">{humanise(a.type)} · {fmtDateTime(a.at)} · {who(a.actorUid)}</p><p className="font-medium">{a.summary}{a.offerMinor ? ` · ${fmtMoneyMinor(a.offerMinor)}` : ''}</p>{a.body && <p className="whitespace-pre-line text-sm text-muted">{a.body}</p>}</li>)}</ol>
                </Card>
              </div>
              <aside className="space-y-6">
                <Card title="Contact">
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold">{o.contact.name} <span className="font-normal text-muted">({humanise(o.contact.role)})</span></p>
                    {o.contact.phone && <p><a className="text-secondary underline" href={`tel:+${o.contact.phone}`}>+{o.contact.phone}</a></p>}
                    {o.contact.email && <p><a className="text-secondary underline" href={`mailto:${o.contact.email}`}>{o.contact.email}</a></p>}
                    <p className="text-muted">{o.contact.consentToContact ? 'Agreed to be contacted' : 'No contact consent recorded'}</p>
                    <p className="text-muted">Source: {humanise(o.channel)}{o.referrer ? `, ${o.referrer.name}` : ''}</p>
                  </div>
                </Card>
                <Card title="Property">
                  <dl className="space-y-1 text-sm">{([['For', o.listingType === 'RENT' ? 'Rent' : 'Sale'], ['Type', PROPERTY_TYPE_LABELS[o.propertyType]], ['Bedrooms', o.bedrooms], ['Bathrooms', o.bathrooms], ['Asking', o.askingPriceMinor ? fmtMoneyMinor(o.askingPriceMinor) : 'Not set']] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
                  {o.notes && <p className="mt-3 whitespace-pre-line text-sm">{o.notes}</p>}
                </Card>
                {o.possibleDuplicates.length > 0 && <Duplicates o={o} act={act} busy={busy} editable={open} />}
                <Terms key={`${o.terms?.at}${o.askingPriceMinor}`} o={o} act={act} busy={busy} editable={open} />
                <FollowUp o={o} act={act} busy={busy} />
                <Responsibility o={o} act={act} busy={busy} who={who} />
              </aside>
            </div>
            <Modal open={!!move} onClose={() => setMove(null)} title={move ? moveLabel(o.stage, move) : ''}>
              <div className="space-y-4">
                {move === 'LOST' && <Field label="Reason">{(p) => <Select {...p} value={lost} onChange={(e) => setLost(e.target.value as typeof lost)}>{SOURCING_LOST_REASONS.map((r) => <option key={r} value={r}>{humanise(r)}</option>)}</Select>}</Field>}
                {move === 'APPROVED' && <p className="text-sm text-muted">You are confirming that the recorded evidence and terms are good enough to list this home. This is not a legal title check.</p>}
                <Field label={deciding && move !== 'APPROVED' ? 'Explain the decision' : 'Note (optional)'}>{(p) => <Textarea {...p} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
              </div>
              <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setMove(null)}>Back</Button><Button loading={busy} disabled={deciding && move !== 'APPROVED' && note.trim().length < 3} onClick={async () => { if (await act({ action: 'MOVE', to: move!, note: note || undefined, lostReason: move === 'LOST' ? lost : undefined }, 'Opportunity updated')) setMove(null); }}>Confirm</Button></div>
            </Modal>
            <Modal open={converting} onClose={() => setConverting(false)} title="Create the listing draft" wide><Convert agents={agents} act={act} busy={busy} onDone={() => setConverting(false)} /></Modal>
          </>
        );
      }}
    </DataState>
  );
}

function Checks({ o, act, busy, who }: { o: SourcingOpportunity; act: Act; busy: boolean; who: (uid: string | null) => string }) {
  const [editing, setEditing] = useState<SourcingCheckType | null>(null);
  const [f, setF] = useState<{ status: 'PASSED' | 'FAILED'; note: string }>({ status: 'PASSED', note: '' });
  const can = o.stage === 'VERIFICATION' || o.stage === 'NEGOTIATION';
  return (
    <Card title="Checks">
      <p className="mb-3 text-sm text-muted">Record what you saw. A passed check is our own review, not a legal guarantee of ownership.</p>
      <ul className="divide-y divide-line">
        {SOURCING_CHECKS.map((c) => {
          const k = o.checks[c];
          return (
            <li key={c} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0"><p className="font-semibold">{SOURCING_CHECK_LABELS[c]}</p>{k.note && <p className="text-sm">{k.note}</p>}{k.at && <p className="text-xs text-muted">{who(k.reviewerUid)} · {fmtDateTime(k.at)}</p>}</div>
              <span className="flex items-center gap-2"><Badge tone={k.status === 'PASSED' ? 'green' : k.status === 'FAILED' ? 'red' : 'neutral'}>{humanise(k.status)}</Badge>{can && <Button size="sm" variant="ghost" aria-label={`Record: ${SOURCING_CHECK_LABELS[c]}`} onClick={() => { setF({ status: 'PASSED', note: '' }); setEditing(c); }}>Record</Button>}</span>
            </li>
          );
        })}
      </ul>
      {!can && ['NEW', 'CONTACTED'].includes(o.stage) && <p className="mt-2 text-sm text-muted">Checks open once this moves to verification.</p>}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing ? SOURCING_CHECK_LABELS[editing] : ''}>
        <div className="space-y-4">
          <Field label="Result">{(p) => <Select {...p} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as 'PASSED' })}><option value="PASSED">Passed</option><option value="FAILED">Failed</option></Select>}</Field>
          <Field label="What did you see?" hint="At least 20 characters. Say which document or visit this is based on. Do not type ID numbers here.">{(p) => <Textarea {...p} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />}</Field>
          <div className="text-right"><Button loading={busy} disabled={f.note.trim().length < 20} onClick={async () => { if (await act({ action: 'CHECK', check: editing!, ...f }, 'Check recorded')) setEditing(null); }}>Save check</Button></div>
        </div>
      </Modal>
    </Card>
  );
}

function Documents({ o, reload, who }: { o: SourcingOpportunity; reload: () => Promise<void>; who: (uid: string | null) => string }) {
  const { api } = useSession();
  const { run, busy } = useRun();
  const file = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<string>('OWNERSHIP');
  const [chosen, setChosen] = useState(false);
  async function upload() {
    const f = file.current?.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.set('file', f); fd.set('kind', kind);
    if (await run(() => api.request('POST', `/api/v1/sourcing/opportunities/${o.id}/documents`, fd), 'File added')) { file.current!.value = ''; setChosen(false); await reload(); }
  }
  const open = (d: SourcingDocument) => run(async () => {
    const url = URL.createObjectURL(await api.download(`/api/v1/sourcing/opportunities/${o.id}/documents/${d.id}`));
    const a = Object.assign(document.createElement('a'), { href: url, download: d.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }, 'File downloaded');
  return (
    <Card title="Private files">
      <p className="mb-3 text-sm text-muted">ID, ownership papers and mandates. Only the sourcing team on this case can open them, and every download is logged.</p>
      <ul className="divide-y divide-line">{o.documents.map((d) => <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span className="min-w-0"><span className="block truncate font-medium">{d.name}</span><span className="text-muted">{humanise(d.kind)} · {who(d.uploadedBy)}</span></span><Button size="sm" variant="ghost" disabled={busy} aria-label={`Download ${d.name}`} onClick={() => open(d)}>Download</Button></li>)}</ul>
      {!o.documents.length && <p className="text-sm">No files yet.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <Select aria-label="File type" className="w-auto" value={kind} onChange={(e) => setKind(e.target.value)}>{SOURCING_DOCUMENT_KINDS.map((k) => <option key={k} value={k}>{humanise(k)}</option>)}</Select>
        <input ref={file} type="file" aria-label="Choose a file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setChosen(!!e.target.files?.length)} className="max-w-full text-sm" />
        <Button size="sm" loading={busy} disabled={!chosen} onClick={upload}>Add file</Button>
      </div>
    </Card>
  );
}

function LogActivity({ act, busy }: { act: Act; busy: boolean }) {
  const empty = { type: 'CALL' as 'CALL' | 'SITE_VISIT' | 'NEGOTIATION' | 'NOTE', summary: '', body: '', offer: '' };
  const [f, setF] = useState(empty);
  return (
    <Card title="Record an activity">
      <form className="grid gap-3 md:grid-cols-[160px_1fr]" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'LOG', type: f.type, summary: f.summary, body: f.body || undefined, offer: f.type === 'NEGOTIATION' && f.offer ? Number(f.offer) : undefined }, 'Activity recorded')) setF(empty); }}>
        <Select aria-label="Activity type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as 'CALL' })}>{(['CALL', 'SITE_VISIT', 'NEGOTIATION', 'NOTE'] as const).map((t) => <option key={t} value={t}>{humanise(t)}</option>)}</Select>
        <Input aria-label="Summary" placeholder="What happened?" value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} />
        {f.type === 'NEGOTIATION' && <Input aria-label="Offer in KES (optional)" placeholder="Offer in KES (optional)" type="number" min={1} className="md:col-span-2" value={f.offer} onChange={(e) => setF({ ...f, offer: e.target.value })} />}
        <Textarea aria-label="Details" placeholder="Details (optional)" rows={2} className="md:col-span-2" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
        <div className="md:col-span-2 md:text-right"><Button type="submit" size="sm" loading={busy} disabled={f.summary.trim().length < 3}>Save activity</Button></div>
      </form>
    </Card>
  );
}

function Duplicates({ o, act, busy, editable }: { o: SourcingOpportunity; act: Act; busy: boolean; editable: boolean }) {
  const [note, setNote] = useState('');
  return (
    <Card title="Possible duplicates">
      <ul className="space-y-1 text-sm">{o.possibleDuplicates.map((d) => <li key={d.id}>{d.kind === 'opportunity' ? <Link className="underline" href={`/sourcing/${d.id}`}>{d.reason}</Link> : d.reason}</li>)}</ul>
      {o.duplicateResolution ? <p className="mt-3 text-sm">Reviewed: {o.duplicateResolution.note}</p> : editable && (
        <div className="mt-3 space-y-3"><Field label="Why is this not a duplicate?" hint="At least 10 characters">{(p) => <Textarea {...p} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}</Field><Button size="sm" loading={busy} disabled={note.trim().length < 10} onClick={() => act({ action: 'RESOLVE_DUPLICATES', note }, 'Duplicates reviewed')}>Save review</Button></div>
      )}
    </Card>
  );
}

function Terms({ o, act, busy, editable }: { o: SourcingOpportunity; act: Act; busy: boolean; editable: boolean }) {
  const t = o.terms;
  const [price, setPrice] = useState(o.askingPriceMinor ? String(o.askingPriceMinor / 100) : '');
  const [f, setF] = useState({ kind: t?.commissionFixedMinor != null ? 'fixed' : 'percent', value: t?.commissionBps != null ? String(t.commissionBps / 100) : t?.commissionFixedMinor != null ? String(t.commissionFixedMinor / 100) : '', referral: t?.referralFeeMinor ? String(t.referralFeeMinor / 100) : '', note: t?.note ?? '' });
  if (!editable) return (
    <Card title="Terms"><p className="text-sm">{t ? `Commission ${t.commissionBps != null ? `${t.commissionBps / 100}%` : fmtMoneyMinor(t.commissionFixedMinor!)}${t.referralFeeMinor ? `, referral fee ${fmtMoneyMinor(t.referralFeeMinor)}` : ''}` : 'Not recorded'}</p>{t?.note && <p className="mt-1 text-sm text-muted">{t.note}</p>}</Card>
  );
  return (
    <Card title="Price and terms">
      <div className="flex items-end gap-2"><div className="flex-1"><Field label="Asking price (KES)">{(p) => <Input {...p} type="number" min={1} value={price} onChange={(e) => setPrice(e.target.value)} />}</Field></div><Button size="sm" variant="secondary" className="mb-1" disabled={busy || !(Number(price) > 0)} onClick={() => act({ action: 'SET_PRICE', askingPrice: Number(price) }, 'Asking price saved')}>Save price</Button></div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Field label="Commission">{(p) => <Select {...p} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="percent">Percent</option><option value="fixed">Fixed KES</option></Select>}</Field>
        <Field label={f.kind === 'percent' ? 'Percentage' : 'Amount'}>{(p) => <Input {...p} type="number" min={0} step="any" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} />}</Field>
        <div className="col-span-2"><Field label="Referral fee in KES (optional)">{(p) => <Input {...p} type="number" min={0} value={f.referral} onChange={(e) => setF({ ...f, referral: e.target.value })} />}</Field></div>
        <div className="col-span-2"><Field label="What was agreed (optional)">{(p) => <Textarea {...p} rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />}</Field></div>
      </div>
      <Button size="sm" className="mt-3" loading={busy} disabled={f.value === ''} onClick={() => act({ action: 'SET_TERMS', ...(f.kind === 'percent' ? { commissionPercent: Number(f.value) } : { commissionFixed: Number(f.value) }), referralFee: f.referral ? Number(f.referral) : undefined, note: f.note || undefined }, 'Terms saved')}>Save terms</Button>
    </Card>
  );
}

function FollowUp({ o, act, busy }: { o: SourcingOpportunity; act: Act; busy: boolean }) {
  const [at, setAt] = useState('');
  const [note, setNote] = useState('');
  if (['CONVERTED', 'REJECTED', 'LOST'].includes(o.stage)) return null;
  return (
    <Card title="Follow-up">
      {o.nextFollowUpAt && <p className="mb-3 text-sm">Due {fmtDateTime(o.nextFollowUpAt)}{o.followUpNote ? `: ${o.followUpNote}` : ''} <button type="button" className="underline" disabled={busy} onClick={() => act({ action: 'FOLLOW_UP', at: null }, 'Follow-up cleared')}>Clear</button></p>}
      <div className="space-y-3"><Field label="When">{(p) => <Input {...p} type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />}</Field><Field label="About (optional)">{(p) => <Input {...p} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        <Button size="sm" variant="secondary" loading={busy} disabled={!at} onClick={async () => { if (await act({ action: 'FOLLOW_UP', at: new Date(at).toISOString(), note: note || undefined }, 'Follow-up scheduled')) { setAt(''); setNote(''); } }}>Schedule</Button></div>
    </Card>
  );
}

function Responsibility({ o, act, busy, who }: { o: SourcingOpportunity; act: Act; busy: boolean; who: (uid: string | null) => string }) {
  const { api, can } = useSession();
  const team = useApi(() => api.request<{ uid: string; name: string }[]>('GET', '/api/v1/sourcing/team'), [api], can('sourcing:assign'));
  const [uid, setUid] = useState('');
  return (
    <Card title="Responsibility">
      <dl className="space-y-1 text-sm">{([['Responsible', who(o.assigneeUid)], ['Sourced by', who(o.sourcedBy)], ['Verified by', o.verifiedBy.map(who).join(', ') || '—'], ['Submitted by', who(o.submittedBy)], ['Decided by', who(o.decidedBy)], ['Listing created by', who(o.convertedBy)]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl>
      {can('sourcing:assign') && o.stage !== 'CONVERTED' && (team.error ? <p className="mt-3 text-sm text-danger">{team.error}</p> : team.data && (team.data.length
        ? <div className="mt-4 flex gap-2"><Select aria-label="Assign to" value={uid} onChange={(e) => setUid(e.target.value)}><option value="">Choose…</option>{team.data.map((t) => <option key={t.uid} value={t.uid}>{t.name}</option>)}</Select><Button size="sm" disabled={!uid || busy} onClick={() => act({ action: 'ASSIGN', uid }, 'Responsibility assigned')}>Assign</Button></div>
        : <p className="mt-3 text-sm text-muted">No one has a sourcing role yet. An administrator can add one in Users &amp; roles.</p>))}
    </Card>
  );
}

function Convert({ agents, act, busy, onDone }: { agents: Detail['agents']; act: Act; busy: boolean; onDone: () => void }) {
  const [f, setF] = useState({ agentId: '', title: '', description: '', furnishing: 'UNFURNISHED', sizeSqm: '', amenities: [] as string[] });
  if (!agents.length) return <p>There is no active agent to give this listing to. Approve or activate an agent first.</p>;
  return (
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'CONVERT', agentId: f.agentId, title: f.title, description: f.description, furnishing: f.furnishing as 'FURNISHED', sizeSqm: f.sizeSqm ? Number(f.sizeSqm) : null, amenities: f.amenities as (typeof AMENITIES)[number][] }, 'Listing draft created')) onDone(); }}>
      <p className="text-sm text-muted">This creates a draft for the agent. Nothing is public until it has photos and passes listing review.</p>
      <Field label="Listing agent">{(p) => <Select {...p} value={f.agentId} onChange={(e) => setF({ ...f, agentId: e.target.value })}><option value="">Choose…</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>}</Field>
      <Field label="Title" hint="10–120 characters">{(p) => <Input {...p} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />}</Field>
      <Field label="Description" hint="At least 80 characters. Only describe what was seen on the visit.">{(p) => <Textarea {...p} rows={5} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Furnishing">{(p) => <Select {...p} value={f.furnishing} onChange={(e) => setF({ ...f, furnishing: e.target.value })}>{FURNISHING.map((x) => <option key={x} value={x}>{humanise(x)}</option>)}</Select>}</Field>
        <Field label="Size in m² (optional)">{(p) => <Input {...p} type="number" min={1} value={f.sizeSqm} onChange={(e) => setF({ ...f, sizeSqm: e.target.value })} />}</Field>
      </div>
      <fieldset><legend className="field-label">Amenities seen</legend><div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">{AMENITIES.map((a) => <label key={a} className="flex items-center gap-2"><input type="checkbox" checked={f.amenities.includes(a)} onChange={(e) => setF({ ...f, amenities: e.target.checked ? [...f.amenities, a] : f.amenities.filter((x) => x !== a) })} /> {AMENITY_LABELS[a]}</label>)}</div></fieldset>
      <div className="text-right"><Button type="submit" loading={busy} disabled={!f.agentId || f.title.trim().length < 10 || f.description.trim().length < 80}>Create listing draft</Button></div>
    </form>
  );
}
