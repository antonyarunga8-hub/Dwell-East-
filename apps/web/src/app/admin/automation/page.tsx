'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AUTOMATION_ENGINE, NOTIFICATION_CHANNELS, type AutomationExecution, type AutomationRule, type NotificationChannel } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, EmptyState, Field, Input, Modal, Select, Tabs } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDateTime, humanise } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

const CHANNEL: Record<NotificationChannel, string> = { IN_APP: 'In app', EMAIL: 'Email', WHATSAPP: 'WhatsApp', PUSH: 'Push' };

type Overview = { rules: AutomationRule[]; problems: AutomationExecution[]; pause: { reason: string | null; at: string } | null; waiting: number; last?: Record<string, AutomationExecution> };
export default function AutomationPage() {
  const { api } = useSession();
  const [tab, setTab] = useState<'rules' | 'log'>('rules');
  const state = useApi(() => api.request<Overview>('GET', '/api/v1/admin/automation'), [api]);
  const { run, busy } = useRun();
  const [reason, setReason] = useState<string | null>(null);
  const pause = async (paused: boolean) => { if (await run(async () => state.setData(await api.request<Overview>('POST', '/api/v1/admin/automation/pause', { paused, reason: paused ? reason : null })), paused ? 'Automation paused' : 'Automation resumed')) setReason(null); };
  return (
    <>
      <PageHeader title="Automation" subtitle="What happens by itself after an event. You can turn a rule off, change how long a task waits, or choose channels." actions={<><Tabs value={tab} onChange={setTab} items={[{ value: 'rules', label: 'Rules' }, { value: 'log', label: 'Run log' }]} />{state.data && !state.data.pause && <Button variant="secondary" onClick={() => setReason('')}>Pause all</Button>}</>} />
      <DataState state={state}>
        {(d) => (
          <>
            {d.pause && <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent-ink"><p><strong>All automation is paused</strong> since {fmtDateTime(d.pause.at)}: {d.pause.reason}. {d.waiting} {d.waiting === 1 ? 'event is' : 'events are'} waiting and will run after you resume.</p><Button size="sm" loading={busy} onClick={() => pause(false)}>Resume</Button></div>}
            {tab === 'log' ? <RunLog rules={d.rules} /> : <>
              {d.problems.length > 0 && <section className="card mb-6 border-danger/40 p-5"><h2 className="text-lg font-bold">Not finished</h2><p className="text-sm text-muted">Pending steps are tried again automatically. Failed ones used all their attempts.</p><ul className="mt-3 divide-y divide-line text-sm">{d.problems.map((p) => <Run key={p.id} x={p} rules={d.rules} reload={state.reload} />)}</ul></section>}
              <p className="mb-3 text-sm text-muted">While a rule is off, its events pass by and are not replayed later. <Link className="underline" href="/marketing/assistant?task=RULES">Ask AI for suggestions</Link></p>
              <details className="card mb-3 p-5 text-sm"><summary className="cursor-pointer font-semibold">How every rule runs</summary><dl className="mt-3 grid gap-3 sm:grid-cols-2">{([['When', AUTOMATION_ENGINE.mode], ['Permission', AUTOMATION_ENGINE.permission], ['Repeats', AUTOMATION_ENGINE.idempotencyKey], ['Retries', AUTOMATION_ENGINE.retry], ['Time limit', AUTOMATION_ENGINE.timeout], ['Failures', AUTOMATION_ENGINE.onFailure], ['Records', AUTOMATION_ENGINE.record]] as const).map(([k, v]) => <div key={k}><dt className="font-semibold">{k}</dt><dd className="text-muted">{v}</dd></div>)}</dl></details>
              <ul className="space-y-3">{d.rules.map((r) => <Rule key={JSON.stringify(r)} rule={r} last={d.last?.[r.id]} reload={state.reload} />)}</ul>
            </>}
          </>
        )}
      </DataState>
      <Modal open={reason !== null} onClose={() => setReason(null)} title="Pause all automation?">
        <p className="mb-4 text-sm">Notifications, reminders and automatic tasks stop, including payment and viewing messages. Events wait and run once you resume.</p>
        <Field label="Why?">{(p) => <Input {...p} value={reason ?? ''} onChange={(e) => setReason(e.target.value)} />}</Field>
        <div className="mt-5 text-right"><Button loading={busy} disabled={(reason ?? '').trim().length < 3} onClick={() => pause(true)}>Pause all</Button></div>
      </Modal>
    </>
  );
}

function RunLog({ rules }: { rules: AutomationRule[] }) {
  const { api } = useSession();
  const [q, setQ] = useState({ ruleId: '', status: '' });
  const state = useApi(() => api.request<AutomationExecution[]>('GET', '/api/v1/admin/automation/runs', undefined, q), [api, q.ruleId, q.status]);
  return (
    <>
      <div className="mb-4 grid gap-2 sm:flex"><Select aria-label="Rule" className="sm:w-auto" value={q.ruleId} onChange={(e) => setQ({ ...q, ruleId: e.target.value })}><option value="">All rules</option>{rules.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select><Select aria-label="Result" className="sm:w-auto" value={q.status} onChange={(e) => setQ({ ...q, status: e.target.value })}><option value="">Any result</option><option value="SUCCEEDED">Succeeded</option><option value="PENDING">Pending</option><option value="FAILED">Failed</option></Select></div>
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No runs to show" body={q.ruleId || q.status ? 'No runs match these filters.' : 'Each automatic step is listed here after it runs.'} />)}>{(d) => <ul className="card divide-y divide-line px-5 py-2 text-sm">{d.map((x) => <Run key={x.id} x={x} rules={rules} reload={state.reload} />)}</ul>}</DataState>
    </>
  );
}

function Run({ x, rules, reload }: { x: AutomationExecution; rules: AutomationRule[]; reload: () => Promise<void> }) {
  const { api } = useSession();
  const { run, busy } = useRun();
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <span className="min-w-0 break-words">{rules.find((r) => r.id === x.ruleId)?.name ?? x.ruleId}<span className="block text-xs text-muted">Step {x.actionIndex + 1}{x.trigger ? ` after ${x.trigger}` : ''} · {fmtDateTime(x.updatedAt)}{x.lastError ? ` · ${x.lastError}` : ''}</span></span>
      <span className="flex items-center gap-2">{x.status === 'FAILED' && <Button size="sm" variant="secondary" loading={busy} onClick={async () => { await run(async () => { const r = await api.request<AutomationExecution>('POST', '/api/v1/admin/automation/runs', { id: x.id }); if (r.status === 'FAILED') throw new Error(r.lastError ?? 'It failed again'); }, 'Step started again'); await reload(); }}>Try again</Button>}<Badge tone={x.status === 'FAILED' ? 'red' : x.status === 'PENDING' ? 'orange' : 'green'}>{humanise(x.status)}, {x.attempts} {x.attempts === 1 ? 'attempt' : 'attempts'}</Badge></span>
    </li>
  );
}

function Rule({ rule, last, reload }: { rule: AutomationRule; last?: AutomationExecution; reload: () => Promise<void> }) {
  const { api } = useSession();
  const { run, busy } = useRun();
  const [r, setR] = useState(rule);
  const changed = JSON.stringify(r) !== JSON.stringify(rule);
  const setAction = (i: number, patch: object) => setR((x) => ({ ...x, actions: x.actions.map((a, j) => (i === j ? ({ ...a, ...patch } as typeof a) : a)) }));
  const valid = r.actions.every((a) => (a.type === 'notify' ? a.channels.length > 0 : 'dueInMinutes' in a ? a.dueInMinutes >= 5 : true));
  async function save() {
    const actions = r.actions.flatMap((a, index): { index: number; channels?: NotificationChannel[]; dueInMinutes?: number }[] => (a.type === 'notify' ? [{ index, channels: a.channels }] : 'dueInMinutes' in a ? [{ index, dueInMinutes: a.dueInMinutes }] : []));
    if (await run(() => api.request('PUT', `/api/v1/admin/automation/${r.id}`, { enabled: r.enabled, actions }), 'Rule saved')) await reload();
  }
  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">{r.name}</h2><p className="text-xs text-muted">When: {r.trigger}{r.conditions.length ? `, if ${r.conditions.map((c) => `${c.field} ${c.op} ${String(c.value ?? '')}`).join(' and ')}` : ''}. Tried up to {r.maxAttempts} times.{last && ` Last run ${fmtDateTime(last.updatedAt)}: ${humanise(last.status).toLowerCase()}.`}</p></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={r.enabled} onChange={(e) => setR({ ...r, enabled: e.target.checked })} /> On</label></div>
      <ul className="mt-3 space-y-3 text-sm">{r.actions.map((a, i) => (
        <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {a.type === 'notify' ? <><span className="text-muted">Tell {({ subject_user: 'the person concerned' } as Record<string, string>)[a.recipient] ?? `the ${a.recipient.replace(/_/g, ' ')}`} by</span>{NOTIFICATION_CHANNELS.map((c) => <label key={c} className="flex items-center gap-1.5"><input type="checkbox" checked={a.channels.includes(c)} onChange={(e) => setAction(i, { channels: e.target.checked ? [...a.channels, c] : a.channels.filter((x) => x !== c) })} /> {CHANNEL[c]}</label>)}</>
            : 'dueInMinutes' in a ? <><span className="text-muted">Create the {a.type === 'create_marketing_task' ? 'marketing ' : ''}task “{a.title.replace('“{name}”', 'the item')}”, due after</span><Input aria-label={`Minutes until “${a.title}” is due`} type="number" min={5} className="w-28" value={a.dueInMinutes} onChange={(e) => setAction(i, { dueInMinutes: Number(e.target.value) })} /><span className="text-muted">minutes</span></>
              : <span className="text-muted">{({ create_landing_page: 'Add an empty landing page draft and point the campaign at it', save_campaign_report: 'Save the campaign’s results as they stand' } as Record<string, string>)[a.type] ?? humanise(a.type.toUpperCase())}</span>}
        </li>
      ))}</ul>
      {changed && <div className="mt-4 flex gap-2"><Button size="sm" loading={busy} disabled={!valid} onClick={save}>Save rule</Button><Button size="sm" variant="ghost" onClick={() => setR(rule)}>Undo</Button>{!valid && <p className="self-center text-sm text-danger">Choose at least one channel, and a wait of 5 minutes or more.</p>}</div>}
    </li>
  );
}
