'use client';

import { useState } from 'react';
import { NOTIFICATION_CHANNELS, type AutomationExecution, type AutomationRule, type NotificationChannel } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, Input } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDateTime, humanise } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

const CHANNEL: Record<NotificationChannel, string> = { IN_APP: 'In app', EMAIL: 'Email', WHATSAPP: 'WhatsApp', PUSH: 'Push' };

export default function AutomationPage() {
  const { api } = useSession();
  const state = useApi(() => api.request<{ rules: AutomationRule[]; problems: AutomationExecution[] }>('GET', '/api/v1/admin/automation'), [api]);
  return (
    <>
      <PageHeader title="Automation" subtitle="What happens by itself after an event. You can turn a rule off, change how long a task waits, or choose channels." />
      <DataState state={state}>
        {(d) => (
          <>
            {d.problems.length > 0 && <section className="card mb-6 border-danger/40 p-5"><h2 className="text-lg font-bold">Not finished</h2><p className="text-sm text-muted">Pending steps are tried again automatically. Failed ones used all their attempts.</p><ul className="mt-3 divide-y divide-line text-sm">{d.problems.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2"><span>{d.rules.find((r) => r.id === p.ruleId)?.name ?? p.ruleId}<span className="block text-xs text-muted">{p.lastError ?? 'Waiting to run'} · {fmtDateTime(p.updatedAt)}</span></span><Badge tone={p.status === 'FAILED' ? 'red' : 'orange'}>{humanise(p.status)}, {p.attempts} {p.attempts === 1 ? 'attempt' : 'attempts'}</Badge></li>)}</ul></section>}
            <ul className="space-y-3">{d.rules.map((r) => <Rule key={JSON.stringify(r)} rule={r} reload={state.reload} />)}</ul>
          </>
        )}
      </DataState>
    </>
  );
}

function Rule({ rule, reload }: { rule: AutomationRule; reload: () => Promise<void> }) {
  const { api } = useSession();
  const { run, busy } = useRun();
  const [r, setR] = useState(rule);
  const changed = JSON.stringify(r) !== JSON.stringify(rule);
  const setAction = (i: number, patch: object) => setR((x) => ({ ...x, actions: x.actions.map((a, j) => (i === j ? ({ ...a, ...patch } as typeof a) : a)) }));
  const valid = r.actions.every((a) => (a.type === 'notify' ? a.channels.length > 0 : a.type === 'create_task' ? a.dueInMinutes >= 5 : true));
  async function save() {
    const actions = r.actions.flatMap((a, index): { index: number; channels?: NotificationChannel[]; dueInMinutes?: number }[] => (a.type === 'notify' ? [{ index, channels: a.channels }] : a.type === 'create_task' ? [{ index, dueInMinutes: a.dueInMinutes }] : []));
    if (await run(() => api.request('PUT', `/api/v1/admin/automation/${r.id}`, { enabled: r.enabled, actions }), 'Rule saved')) await reload();
  }
  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold">{r.name}</h2><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={r.enabled} onChange={(e) => setR({ ...r, enabled: e.target.checked })} /> On</label></div>
      <ul className="mt-3 space-y-3 text-sm">{r.actions.map((a, i) => (
        <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {a.type === 'notify' ? <><span className="text-muted">Tell {({ subject_user: 'the person concerned' } as Record<string, string>)[a.recipient] ?? `the ${a.recipient.replace(/_/g, ' ')}`} by</span>{NOTIFICATION_CHANNELS.map((c) => <label key={c} className="flex items-center gap-1.5"><input type="checkbox" checked={a.channels.includes(c)} onChange={(e) => setAction(i, { channels: e.target.checked ? [...a.channels, c] : a.channels.filter((x) => x !== c) })} /> {CHANNEL[c]}</label>)}</>
            : a.type === 'create_task' ? <><span className="text-muted">Create the task “{a.title}”, due after</span><Input aria-label={`Minutes until “${a.title}” is due`} type="number" min={5} className="w-28" value={a.dueInMinutes} onChange={(e) => setAction(i, { dueInMinutes: Number(e.target.value) })} /><span className="text-muted">minutes</span></>
              : <span className="text-muted">{humanise(a.type.toUpperCase())}</span>}
        </li>
      ))}</ul>
      {changed && <div className="mt-4 flex gap-2"><Button size="sm" loading={busy} disabled={!valid} onClick={save}>Save rule</Button><Button size="sm" variant="ghost" onClick={() => setR(rule)}>Undo</Button>{!valid && <p className="self-center text-sm text-danger">Choose at least one channel, and a wait of 5 minutes or more.</p>}</div>}
    </li>
  );
}
