'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { CONFIDENCE_METHOD, EVIDENCE_QUALITY, EVIDENCE_SOURCES, NICHE_FIELD_KEYS, NICHE_FIELDS, NICHE_STATUSES, type Confidence, type MarketingChannel, type NicheEvidence, type NicheField, type NicheRecord, type NicheStatement } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { channelLabel } from '@/components/marketing/campaign-form';
import { StatementBadge } from '@/components/marketing/pieces';
import { Badge, Button, Field, Input, Modal, Select, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDate, humanise } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { lastDays, useRun } from '@/lib/use-run';

type Niche = NicheRecord & { researched: boolean; name: string; audience: string; evidence: NicheEvidence[]; confidence: Confidence; gaps: NicheField[]; figures: { leads: number; qualified: number; converted: number; listings: number; searches: number }; figureDays: number };
const SOURCE: Record<NicheEvidence['source'], string> = { OWN_RECORDS: 'Our own records', OFFICIAL: 'Official source', RESEARCH: 'Published research', INTERVIEW: 'Interviews', NEWS: 'News', OTHER: 'Other' };

export default function NichePage() {
  const { id } = useParams<{ id: string }>();
  const { api, can } = useSession();
  const { run, busy } = useRun();
  const path = `/api/v1/marketing/niches/${id}`;
  const state = useApi(() => api.request<Niche>('GET', path), [api, path]);
  const [edit, setEdit] = useState<{ field: NicheField; s?: NicheStatement } | null>(null);
  const [adding, setAdding] = useState(false);
  const change = (method: string, p: string, body: object | undefined, ok: string) => run(async () => state.setData(await api.request<Niche>(method, `${path}${p}`, body)), ok);
  return (
    <DataState state={state}>{(n) => (
      <>
        <PageHeader title={n.name} subtitle={n.audience} actions={<Link className="text-sm font-semibold text-secondary underline" href="/marketing/niches">All niches</Link>} />
        <section className="card mb-6 p-5">
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">{([['Leads', n.figures.leads], ['Qualified', n.figures.qualified], ['Customers', n.figures.converted], ['Matching homes live', n.figures.listings], ['Matching saved searches', n.figures.searches]] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="text-xl font-extrabold">{v}</dd></div>)}</dl>
          <p className="mt-2 text-sm text-muted">Leads are from the last {n.figureDays} days and count only those staff have classified.</p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            {can('marketing:approve') ? <>
              <Field label="Status">{(p) => <Select {...p} disabled={busy} value={n.status} onChange={(e) => change('PUT', '', { status: e.target.value }, 'Niche updated')}>{NICHE_STATUSES.map((s) => <option key={s} value={s}>{s === 'UNRESEARCHED' ? 'Not researched' : humanise(s)}</option>)}</Select>}</Field>
              <Field label="Focus">{(p) => <Select {...p} disabled={busy} value={n.priority ?? ''} onChange={(e) => change('PUT', '', { priority: e.target.value || null }, 'Niche updated')}><option value="">None</option><option value="PRIMARY">Primary</option><option value="SECONDARY">Secondary</option></Select>}</Field>
            </> : <p className="text-sm">{n.status === 'UNRESEARCHED' ? 'Not researched' : humanise(n.status)}{n.priority ? `, ${humanise(n.priority).toLowerCase()} focus` : ''}. A marketing manager can change this.</p>}
          </div>
        </section>

        <section className="card mb-6 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Evidence</h2><div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" loading={busy} onClick={() => change('POST', '/own-evidence', undefined, 'Today’s figures saved as evidence')}>Save our figures</Button><Button size="sm" onClick={() => setAdding(true)}>Add evidence</Button></div></div>
          <p className="mt-1 text-sm text-muted">{n.confidence === 'NONE' ? 'No evidence, so no confidence yet' : `${humanise(n.confidence)} confidence`}. {CONFIDENCE_METHOD}</p>
          {n.researched && <p className="text-sm text-muted">Researched {fmtDate(n.researchedAt)}{n.verifiedAt ? `, last fact verified ${fmtDate(n.verifiedAt)}` : ', no fact verified yet'}.</p>}
          {n.evidence.length ? <ul className="mt-3 divide-y divide-line text-sm">{n.evidence.map((e) => <li key={e.id} className="py-3"><p className="font-semibold">{e.url ? <a className="underline" href={e.url} target="_blank" rel="noopener noreferrer">{e.title}</a> : e.title}</p><p>{e.finding}</p><p className="text-muted">{SOURCE[e.source]}, {humanise(e.quality).toLowerCase()}, {fmtDate(e.observedOn)}</p></li>)}</ul> : <p className="mt-3 text-sm">Nothing yet. Add a source or an interview, or save our own figures.</p>}
        </section>

        <h2 className="mb-3 text-xl font-bold">What we think and what we know</h2>
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">{NICHE_FIELD_KEYS.map((f) => (
          <li key={f} className="card p-4">
            <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{NICHE_FIELDS[f]}</h3><Button size="sm" variant="ghost" aria-label={`Add to ${NICHE_FIELDS[f]}`} onClick={() => setEdit({ field: f })}>Add</Button></div>
            <ul className="mt-2 space-y-3 text-sm">{n.statements.filter((s) => s.field === f).map((s) => <li key={s.id}><p>{f === 'channels' ? channelLabel(s.text as MarketingChannel) || s.text : s.text}</p><p className="mt-1 flex flex-wrap items-center gap-2"><StatementBadge kind={s.kind} />{s.byUid === 'system' && <span className="text-xs text-muted">Written with AI as a starting point. Nobody has checked it</span>}{s.evidenceIds.length > 0 && <span className="text-xs text-muted">{n.evidence.filter((e) => s.evidenceIds.includes(e.id)).map((e) => e.title).join(', ')}</span>}<button className="text-xs font-semibold text-secondary underline" onClick={() => setEdit({ field: f, s })}>Edit</button><button className="text-xs text-muted underline" disabled={busy} onClick={() => change('DELETE', `/statements/${s.id}`, undefined, 'Removed')}>Remove</button></p></li>)}</ul>
          </li>))}</ul>
        <Modal open={!!edit} onClose={() => setEdit(null)} title={edit ? NICHE_FIELDS[edit.field] : ''}>{edit && <StatementForm {...edit} evidence={n.evidence} path={path} onDone={(x) => { state.setData(x); setEdit(null); }} />}</Modal>
        <Modal open={adding} onClose={() => setAdding(false)} title="Add evidence">{adding && <EvidenceForm path={path} onDone={(x) => { state.setData(x); setAdding(false); }} />}</Modal>
      </>
    )}</DataState>
  );
}

function StatementForm({ field, s, evidence, path, onDone }: { field: NicheField; s?: NicheStatement; evidence: NicheEvidence[]; path: string; onDone: (n: Niche) => void }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const [f, setF] = useState({ text: s?.text ?? '', kind: s && s.kind !== 'AI_SUGGESTION' ? s.kind : 'HYPOTHESIS', evidenceIds: s?.evidenceIds ?? [] });
  async function save(e: FormEvent) { e.preventDefault(); let n: Niche | null = null; if (await run(async () => { n = await api.request<Niche>('POST', `${path}/statements`, { id: s?.id, field, ...f }); }, 'Saved')) onDone(n!); }
  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <Field label="What it says" error={errors.text}>{(p) => <Textarea {...p} rows={3} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} />}</Field>
      <Field label="How sure are we?">{(p) => <Select {...p} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as 'MISSING' })}><option value="HYPOTHESIS">An assumption to test</option><option value="USER_PROVIDED">Staff know this first hand</option><option value="VERIFIED_FACT">Verified, with fair or strong evidence</option><option value="MISSING">We need to find this out</option></Select>}</Field>
      {evidence.length > 0 ? <fieldset><legend className="field-label">Evidence behind it</legend>{evidence.map((x) => <label key={x.id} className="flex items-start gap-2 py-1 text-sm"><input type="checkbox" className="mt-1" checked={f.evidenceIds.includes(x.id)} onChange={(e) => setF({ ...f, evidenceIds: e.target.checked ? [...f.evidenceIds, x.id] : f.evidenceIds.filter((i) => i !== x.id) })} />{x.title}</label>)}</fieldset> : f.kind === 'VERIFIED_FACT' && <p className="text-sm text-muted">Add evidence to this niche first.</p>}
      {errors.evidenceIds && <p className="text-sm text-danger">{errors.evidenceIds}</p>}
      <div className="text-right"><Button type="submit" loading={busy}>Save</Button></div>
    </form>
  );
}

function EvidenceForm({ path, onDone }: { path: string; onDone: (n: Niche) => void }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const [f, setF] = useState({ source: 'OFFICIAL', title: '', url: '', finding: '', quality: 'FAIR', observedOn: lastDays(1).to });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function save(e: FormEvent) { e.preventDefault(); let n: Niche | null = null; if (await run(async () => { n = await api.request<Niche>('POST', `${path}/evidence`, { ...f, url: f.url.trim() || null }); }, 'Evidence added')) onDone(n!); }
  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <Field label="Where it comes from">{(p) => <Select {...p} value={f.source} onChange={set('source')}>{EVIDENCE_SOURCES.filter((s) => s !== 'OWN_RECORDS').map((s) => <option key={s} value={s}>{SOURCE[s]}</option>)}</Select>}</Field>
      <Field label="Title" error={errors.title}>{(p) => <Input {...p} value={f.title} onChange={set('title')} />}</Field>
      <Field label={f.source === 'INTERVIEW' ? 'Link (optional)' : 'Link'} error={errors.url}>{(p) => <Input {...p} type="url" value={f.url} onChange={set('url')} />}</Field>
      <Field label="What it shows" hint="Leave out names and contact details" error={errors.finding}>{(p) => <Textarea {...p} rows={3} value={f.finding} onChange={set('finding')} />}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Quality">{(p) => <Select {...p} value={f.quality} onChange={set('quality')}>{EVIDENCE_QUALITY.map((q) => <option key={q} value={q}>{humanise(q)}</option>)}</Select>}</Field>
        <Field label="Date of the information" error={errors.observedOn}>{(p) => <Input {...p} type="date" value={f.observedOn} onChange={set('observedOn')} />}</Field>
      </div>
      <div className="text-right"><Button type="submit" loading={busy}>Add evidence</Button></div>
    </form>
  );
}
