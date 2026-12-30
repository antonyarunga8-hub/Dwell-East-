'use client';

import { JOB_ENGINE, type JobDefinition, type JobHealth, type JobName, type JobRun, type JobState } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDateTime } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

type Job = JobDefinition & { id: JobName; state: JobState | null; health: JobHealth };
const HEALTH: Record<JobHealth, [string, 'green' | 'red' | 'orange' | 'neutral']> = { HEALTHY: ['Working', 'green'], FAILING: ['Failing', 'red'], LATE: ['Late', 'orange'], NEVER_RUN: ['Has not run yet', 'neutral'] };

export default function JobsPage() {
  const { api } = useSession();
  const state = useApi(() => api.request<{ jobs: Job[]; runs: JobRun[]; schedulerReady: boolean }>('GET', '/api/v1/admin/jobs'), [api]);
  const { run, busy } = useRun();
  const start = async (j: Job) => { await run(async () => { const r = await api.request<{ ok: boolean; error: string | null }>('POST', `/api/v1/admin/jobs/${j.id}/run`); if (!r.ok) throw new Error(r.error ?? 'The job failed'); }, `${j.name} finished`); await state.reload(); };
  return (
    <>
      <PageHeader title="Scheduled jobs" subtitle="Work that runs in the background every few minutes. Administrators are told when a job fails or stops." />
      <DataState state={state}>{(d) => (
        <>
          {!d.schedulerReady && <p className="mb-5 rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent-ink">CRON_SECRET is not set on this server, so no scheduler can start these jobs. You can still run them by hand.</p>}
          <details className="card mb-5 p-5 text-sm"><summary className="cursor-pointer font-semibold">How every job runs</summary><dl className="mt-3 grid gap-3 sm:grid-cols-2">{[['Schedule', `${JOB_ENGINE.schedule} (${JOB_ENGINE.timeZone})`], ['Who may start it', JOB_ENGINE.signIn], ['By hand', JOB_ENGINE.byHand], ['Time limit', JOB_ENGINE.timeout], ['Who is told', JOB_ENGINE.alerts]].map(([k, v]) => <div key={k}><dt className="font-semibold">{k}</dt><dd className="text-muted">{v}</dd></div>)}</dl></details>
          <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">{d.jobs.map((j) => { const [text, tone] = HEALTH[j.health]; const s = j.state; return (
            <li key={j.id} className="card min-w-0 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="font-bold">{j.name}</h2><Badge tone={tone}>{text}</Badge></div>
              <p className="mt-1 text-sm">{j.purpose}</p>
              <p className="mt-2 text-sm text-muted">Every {j.everyMinutes} minutes. {s?.lastSuccessAt ? `Last finished ${fmtDateTime(s.lastSuccessAt)}.` : 'It has never finished a run here.'}</p>
              {s?.lastError && s.consecutiveFailures > 0 && <p className="mt-1 break-words text-sm text-danger">Failed {s.consecutiveFailures} {s.consecutiveFailures === 1 ? 'time' : 'times'} in a row: {s.lastError}</p>}
              <div className="mt-3 flex flex-wrap items-start gap-3"><Button size="sm" variant="secondary" loading={busy} aria-label={`Run now: ${j.name}`} onClick={() => start(j)}>Run now</Button><details className="min-w-0 flex-1 py-1.5 text-sm"><summary className="cursor-pointer font-semibold text-secondary">Repeats and failures</summary><p className="mt-2">{j.idempotency}</p><p className="mt-1">{j.onFailure}</p></details></div>
            </li>); })}</ul>
          <h2 className="mb-3 mt-8 text-xl font-bold">Recent runs</h2>
          <p className="mb-3 text-sm text-muted">Runs that did something, failed, or were started by hand, for the last 30 days.</p>
          {d.runs.length ? <div role="region" aria-label="Recent runs table" tabIndex={0} className="card overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-line text-muted"><tr><th className="p-3">Started</th><th className="p-3">Job</th><th className="p-3">Result</th><th className="p-3 text-right">Items</th><th className="p-3">Started by</th></tr></thead><tbody>{d.runs.map((r) => <tr key={r.id} className="border-b border-line/60 last:border-0"><td className="p-3">{fmtDateTime(r.startedAt)}</td><td className="p-3">{d.jobs.find((j) => j.id === r.job)?.name ?? r.job}</td><td className="p-3"><Badge tone={r.ok ? 'green' : 'red'}>{r.ok ? 'Finished' : 'Failed'}</Badge>{r.error && <span className="block text-xs text-muted">{r.error}</span>}</td><td className="p-3 text-right">{r.processed}</td><td className="p-3">{r.trigger === 'MANUAL' ? 'By hand' : 'Scheduler'}</td></tr>)}</tbody></table></div> : <p className="card p-5 text-sm text-muted">No runs recorded yet.</p>}
        </>
      )}</DataState>
    </>
  );
}
