'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { AI_FAILURES, AI_TASK_KEYS, AI_TASKS, DEFAULT_AUTOMATION_RULES, MARKETING_RESPONSIBILITIES, SOCIAL_PLATFORMS, type AiDraft, type AiRun, type AiSettings, type AiState, type AiTask, type Campaign, type SocialPlatform } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { channelLabel } from '@/components/marketing/campaign-form';
import { NicheSelect, StatementBadge } from '@/components/marketing/pieces';
import { Badge, Button, EmptyState, Field, Input, Modal, Select, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDateTime } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

type Status = { state: AiState; provider: string | null; model: string | null; promptVersion: string; settings: AiSettings; missing: string[]; usage: { month: string; runs: number; costUsd: number; heldUsd: number }; mineToday: number };
const STATE: Record<AiState, [string, 'green' | 'orange' | 'red' | 'neutral']> = { NOT_CONFIGURED: ['Not set up', 'neutral'], OFF: ['Switched off', 'neutral'], NOT_TESTED: ['On, not tested', 'orange'], READY: ['Ready', 'green'], ERROR: ['Not working', 'red'] };
const usd = (n: number) => `$${n.toFixed(2)}`;
const WRITES: AiTask[] = ['SOCIAL_POST', 'VIDEO_SCRIPT', 'PROPERTY_POST'];

export default function AssistantPage() { return <Suspense><Assistant /></Suspense>; }
function Assistant() {
  const { api, can } = useSession();
  const status = useApi(() => api.request<Status>('GET', '/api/v1/marketing/ai'), [api]);
  const runs = useApi(() => api.request<AiRun[]>('GET', '/api/v1/marketing/ai/runs'), [api]);
  const [open, setOpen] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const refresh = async () => { await Promise.all([runs.reload(), status.reload()]); };
  const current = runs.data?.find((r) => r.id === open);
  return (
    <>
      <PageHeader title="AI assistant" subtitle="It writes drafts and suggestions. It cannot publish, send, spend or assign anything. You decide what to use, and the usual approval still applies." actions={can('ai:configure') && status.data ? <Button variant="secondary" onClick={() => setSettings(true)}>Settings</Button> : undefined} />
      <DataState state={status}>{(s) => { const [text, tone] = STATE[s.state]; const on = s.state === 'READY' || s.state === 'NOT_TESTED' || s.state === 'ERROR'; return (
        <>
          <section className="card mb-6 p-5">
            <div className="flex flex-wrap items-center gap-3"><Badge tone={tone}>{text}</Badge>{s.model && <span className="text-sm text-muted">{s.provider}, {s.model}</span>}</div>
            {s.state === 'NOT_CONFIGURED' && <p className="mt-2 text-sm">No AI provider is connected, so requests are not possible yet. Everything else in marketing works without it.{s.missing.length > 0 && <> Set these on the server, then restart it: {s.missing.map((m) => <code key={m} className="mr-1.5 inline-block rounded bg-line/50 px-1.5 text-xs">{m}</code>)}</>}{!can('ai:configure') && ' An owner of the platform can set it up.'}</p>}
            {s.state === 'OFF' && <p className="mt-2 text-sm">A provider is set up, but the assistant is off. {can('ai:configure') ? 'Open settings to set a monthly limit and switch it on.' : 'An owner of the platform can switch it on.'}</p>}
            {s.state === 'ERROR' && <p className="mt-2 text-sm text-danger">{s.settings.check?.error}</p>}
            {on && <p className="mt-2 text-sm text-muted">This month: {s.usage.runs} requests, about {usd(s.usage.costUsd)} of a {usd(s.settings.monthlyLimitUsd)} limit. You have used {s.mineToday} of {s.settings.dailyRunsPerPerson} today. Answers are deleted after {s.settings.keepDays} days.</p>}
          </section>
          <Ask on={on} onDone={async (r) => { setOpen(r.id); await refresh(); }} />
          <Modal open={settings} onClose={() => setSettings(false)} title="AI settings">{settings && <Settings s={s} onChange={status.setData} />}</Modal>
        </>); }}</DataState>
      <h2 className="mb-3 mt-8 text-xl font-bold">Your answers</h2>
      <DataState state={runs} empty={(d) => (d.length ? null : <EmptyState title="No answers yet" body="What you ask for appears here. Only you can see it." />)}>{(d) => <ul className="space-y-2">{d.map((r) => <li key={r.id} className="card flex flex-wrap items-center justify-between gap-3 p-4 text-sm"><span><span className="font-semibold">{AI_TASKS[r.task].name}</span><span className="block text-muted">{fmtDateTime(r.startedAt)}{r.used.length ? `, ${r.used.length} used` : ''}</span></span><span className="flex items-center gap-2"><Badge tone={r.status === 'DONE' ? 'green' : r.status === 'FAILED' ? 'red' : 'orange'}>{r.status === 'DONE' ? 'Answered' : r.status === 'FAILED' ? 'Failed' : 'Working'}</Badge><Button size="sm" variant="secondary" onClick={() => setOpen(r.id)}>Open</Button></span></li>)}</ul>}</DataState>
      <Modal open={!!current} onClose={() => setOpen(null)} title={current ? AI_TASKS[current.task].name : ''} wide>{current && <Answer r={current} reload={runs.reload} />}</Modal>
    </>
  );
}

function Ask({ on, onDone }: { on: boolean; onDone: (r: AiRun) => Promise<void> }) {
  const { api, can } = useSession();
  const { run, busy, errors } = useRun();
  const q = useSearchParams();
  const [f, setF] = useState({ task: (AI_TASK_KEYS.find((k) => k === q.get('task')) ?? 'SOCIAL_POST') as AiTask, niche: q.get('niche') ?? '', campaignId: q.get('campaign') ?? '', propertyId: q.get('property') ?? '', instructions: '' });
  const [platforms, setPlatforms] = useState<SocialPlatform[]>(['FACEBOOK']);
  // One id per question, so a repeated click is answered once and paid for once.
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const campaigns = useApi(() => api.request<Campaign[]>('GET', '/api/v1/marketing/campaigns'), [api]);
  const homes = useApi(() => api.request<{ id: string; title: string; price: string }[]>('GET', '/api/v1/marketing/listings'), [api], f.task === 'PROPERTY_POST');
  const writes = WRITES.includes(f.task);
  async function ask(e: FormEvent) {
    e.preventDefault();
    let r: AiRun | null = null;
    const ok = await run(async () => {
      r = await api.request<AiRun>('POST', '/api/v1/marketing/ai/runs', { requestId, task: f.task, instructions: f.instructions, niche: f.niche || null, campaignId: f.campaignId || null, propertyId: f.task === 'PROPERTY_POST' ? f.propertyId || null : null, platforms: writes ? platforms : [] }, undefined, 130_000);
      setRequestId(crypto.randomUUID());
      if (r.status === 'FAILED') { await onDone(r); throw new Error(r.failure ?? 'Failed'); }
    }, 'Your request is in the list below');
    if (ok) await onDone(r!);
  }
  return (
    <form onSubmit={ask} className="card grid gap-4 p-5 sm:grid-cols-2" noValidate>
      <Field label="What do you need?" hint={AI_TASKS[f.task].does}>{(p) => <Select {...p} value={f.task} onChange={(e) => setF({ ...f, task: e.target.value as AiTask })}>{AI_TASK_KEYS.filter((k) => k !== 'RULES' || can('crm:configure')).map((k) => <option key={k} value={k}>{AI_TASKS[k].name}</option>)}</Select>}</Field>
      <Field label="Niche" error={errors.niche}>{(p) => <NicheSelect {...p} value={f.niche} onChange={(niche) => setF({ ...f, niche })} none="Not specific" />}</Field>
      <Field label="Campaign (optional)">{(p) => <Select {...p} value={f.campaignId} onChange={(e) => setF({ ...f, campaignId: e.target.value })}><option value="">None</option>{(campaigns.data ?? []).filter((c) => c.status !== 'ARCHIVED').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
      {f.task === 'PROPERTY_POST' && <Field label="Listing" error={errors.propertyId} hint={homes.data && !homes.data.length ? 'No homes are live yet' : undefined}>{(p) => <Select {...p} value={f.propertyId} onChange={(e) => setF({ ...f, propertyId: e.target.value })}><option value="">Choose a listing</option>{(homes.data ?? []).map((h) => <option key={h.id} value={h.id}>{h.title}, {h.price}</option>)}</Select>}</Field>}
      {writes && <fieldset className="sm:col-span-2"><legend className="field-label">Platforms</legend><div className="flex flex-wrap gap-3">{SOCIAL_PLATFORMS.map((s) => <label key={s} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={platforms.includes(s)} onChange={(e) => setPlatforms(e.target.checked ? [...platforms, s] : platforms.filter((x) => x !== s))} />{channelLabel(s)}</label>)}</div>{errors.platforms && <p className="mt-1 text-sm text-danger">{errors.platforms}</p>}</fieldset>}
      <div className="sm:col-span-2"><Field label={f.task === 'QUESTION' ? 'Your question' : 'Anything it should know (optional)'} hint="Do not include customer names, phone numbers or messages" error={errors.instructions}>{(p) => <Textarea {...p} rows={3} value={f.instructions} onChange={(e) => setF({ ...f, instructions: e.target.value })} />}</Field></div>
      <div className="text-right sm:col-span-2"><Button type="submit" loading={busy} disabled={!on}>{on ? 'Ask' : 'Not available yet'}</Button>{busy && <p role="status" className="mt-2 text-sm text-muted">This can take a minute or two.</p>}</div>
    </form>
  );
}

function Answer({ r, reload }: { r: AiRun; reload: () => Promise<void> }) {
  const { api } = useSession();
  const { run, busy } = useRun();
  const [when, setWhen] = useState('');
  const used = (kind: 'draft' | 'action', i: number) => r.used.some((u) => u.kind === kind && u.index === i);
  const use = async (kind: 'draft' | 'action', index: number, ok: string) => { if (await run(() => api.request('POST', `/api/v1/marketing/ai/runs/${r.id}/use`, { kind, index, ...(when ? { scheduledFor: `${when}:00+03:00` } : {}) }), ok)) await reload(); };
  if (r.status !== 'DONE' || !r.output) return <p className="text-sm">{r.status === 'RUNNING' ? 'Still working. Come back in a minute.' : AI_FAILURES[r.failure ?? 'UNAVAILABLE']}</p>;
  const o = r.output;
  const source = (id: string) => r.sources.find((s) => s.id === id)?.label ?? id;
  return (
    <div className="space-y-6 text-sm">
      {r.warnings.length > 0 && <div className="rounded-2xl bg-accent-soft px-4 py-3 text-accent-ink"><p className="font-semibold">Check these before you use it</p><ul className="list-disc pl-5">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>}
      <p className="whitespace-pre-wrap">{o.summary}</p>
      {o.statements.length > 0 && <ul className="divide-y divide-line">{o.statements.map((s, i) => <li key={i} className="py-2"><StatementBadge kind={s.kind} /><p className="mt-1">{s.text}</p>{s.sourceIds.length > 0 && <p className="text-xs text-muted">From: {s.sourceIds.map(source).join(', ')}</p>}</li>)}</ul>}
      {o.drafts.some((d) => d.platform !== 'EMAIL') && <Field label="When should drafts go in the calendar? (Nairobi time)">{(p) => <Input {...p} type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />}</Field>}
      {o.drafts.map((d, i) => <Draft key={i} d={d} done={used('draft', i)} busy={busy} blocked={d.platform !== 'EMAIL' && !when} onUse={() => use('draft', i, 'Saved as a draft. It still needs approval')} />)}
      {o.actions.length > 0 && <section><h3 className="font-bold">Suggested actions</h3><ul className="divide-y divide-line">{o.actions.map((a, i) => <li key={i} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="min-w-0 flex-1">{a.type === 'CREATE_TASK' ? <><span className="font-semibold">{a.title}</span><span className="block text-muted">{MARKETING_RESPONSIBILITIES[a.responsibility].title}, due in {Math.max(1, a.dueInDays)} days. {a.notes}</span></> : <><span className="font-semibold">Turn {a.enabled ? 'on' : 'off'} “{DEFAULT_AUTOMATION_RULES.find((x) => x.id === a.ruleId)?.name ?? a.ruleId}”</span><span className="block text-muted">{a.reason}</span></>}</span>{used('action', i) ? <Badge tone="green">Done</Badge> : <Button size="sm" variant="secondary" loading={busy} onClick={() => use('action', i, a.type === 'CREATE_TASK' ? 'Task added' : 'Rule changed')}>{a.type === 'CREATE_TASK' ? 'Add task' : 'Change rule'}</Button>}</li>)}</ul></section>}
      <p className="text-xs text-muted">Written by {r.provider}, {r.model}. Instructions version {r.promptVersion}. Cost about {usd(r.costMicros / 1e6)}. It was given: {r.sources.map((s) => s.label).join(', ') || 'only your request'}.</p>
    </div>
  );
}

function Draft({ d, done, busy, blocked, onUse }: { d: AiDraft; done: boolean; busy: boolean; blocked: boolean; onUse: () => void }) {
  return (
    <article className="rounded-2xl border border-line p-4">
      <h3 className="font-bold">{d.platform === 'EMAIL' ? 'Email' : channelLabel(d.platform)}: {d.title}</h3>
      <p className="mt-2 whitespace-pre-wrap">{d.text}</p>
      {d.script.length > 0 && <ol className="mt-3 list-decimal pl-5">{d.script.map((x, i) => <li key={i}>{x}</li>)}</ol>}
      <p className="mt-3 text-muted">{[d.cta && `Next step: ${d.cta}`, d.visual && `Picture: ${d.visual}`, d.hashtags.join(' ')].filter(Boolean).join('. ')}</p>
      <div className="mt-3">{done ? <Badge tone="green">Saved as a draft</Badge> : <Button size="sm" loading={busy} disabled={blocked} onClick={onUse}>Save as a draft</Button>}{done && d.platform !== 'EMAIL' && <Link className="ml-3 font-semibold text-secondary underline" href="/marketing/calendar">Open the calendar</Link>}</div>
    </article>
  );
}

function Settings({ s, onChange }: { s: Status; onChange: (s: Status) => void }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const [f, setF] = useState({ enabled: s.settings.enabled, monthlyLimitUsd: String(s.settings.monthlyLimitUsd), dailyRunsPerPerson: String(s.settings.dailyRunsPerPerson), keepDays: String(s.settings.keepDays), dataTermsApproved: !!s.provider && s.settings.dataTerms?.provider === s.provider && s.settings.dataTerms.model === s.model });
  const number = (k: 'monthlyLimitUsd' | 'dailyRunsPerPerson' | 'keepDays', name: string, hint?: string) => <Field label={name} hint={hint} error={errors[k]}>{(p) => <Input {...p} inputMode="decimal" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}</Field>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Every request is paid for by the business account at the AI provider. Requests stop when the monthly limit is reached.</p>
      {number('monthlyLimitUsd', 'Monthly limit in US dollars')}{number('dailyRunsPerPerson', 'Requests per person each day')}{number('keepDays', 'Delete answers after this many days')}
      <div className="rounded-2xl border border-line p-4 text-sm">
        <p className="font-semibold">What is sent to the provider</p>
        <p className="mt-1 text-muted">Marketing records such as the brand profile, niche notes, listings, the calendar and results totals, and whatever staff type. Email addresses and Kenyan phone numbers are removed first. Names that staff type are not.{s.provider === 'Anthropic' && ' Anthropic keeps requests to Claude Opus 5.6 for 30 days.'} Read the provider’s own terms before you agree.</p>
        <label className="mt-3 flex items-start gap-2"><input type="checkbox" className="mt-1" checked={f.dataTermsApproved} disabled={!s.provider} onChange={(e) => setF({ ...f, dataTermsApproved: e.target.checked, enabled: e.target.checked && f.enabled })} /> I have read the provider’s data terms and approve them for Dwell East</label>
        {errors.dataTermsApproved && <p className="mt-1 text-danger">{errors.dataTermsApproved}</p>}
      </div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.enabled} disabled={!s.provider || !f.dataTermsApproved} onChange={(e) => setF({ ...f, enabled: e.target.checked })} /> Let the marketing team use the assistant{!s.provider && ' (add a provider first)'}</label>
      <div className="flex flex-wrap justify-end gap-2">{s.provider && <Button variant="secondary" loading={busy} onClick={() => run(async () => { const r = await api.request<Status>('POST', '/api/v1/marketing/ai/test', undefined, undefined, 60_000); onChange(r); if (r.state === 'ERROR') throw new Error(r.settings.check?.error ?? 'It did not answer'); }, 'The provider answered')}>Test connection</Button>}<Button loading={busy} onClick={() => run(async () => onChange(await api.request<Status>('PUT', '/api/v1/marketing/ai', { enabled: f.enabled, monthlyLimitUsd: Number(f.monthlyLimitUsd), dailyRunsPerPerson: Number(f.dailyRunsPerPerson), keepDays: Number(f.keepDays), dataTermsApproved: f.dataTermsApproved })), 'Settings saved')}>Save</Button></div>
    </div>
  );
}
