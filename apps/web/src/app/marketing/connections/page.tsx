'use client';

import type { ConnectionCheck, ConnectionId, ConnectionState } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDateTime } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

type Connection = { id: ConnectionId; name: string; does: string; steps: string[]; note: string | null; state: ConnectionState; missing: string[]; check: ConnectionCheck | null; canTest: boolean };
const STATE: Record<ConnectionState, [string, 'green' | 'orange' | 'red' | 'neutral']> = { CONNECTED: ['Connected', 'green'], NOT_TESTED: ['Set up, not tested', 'orange'], ERROR: ['Not working', 'red'], NOT_CONNECTED: ['Not connected', 'neutral'], AWAITING_AUTHORISATION: ['Setup not finished', 'orange'], PERMISSIONS_INCOMPLETE: ['Permissions incomplete', 'red'], EXPIRED: ['Access expired', 'red'], UNAVAILABLE: ['Temporarily unavailable', 'orange'], DISCONNECTED: ['Disconnected', 'red'], BY_HAND: ['Posted by hand', 'neutral'] };

export default function ConnectionsPage() {
  const { api, can } = useSession();
  const state = useApi(() => api.request<Connection[]>('GET', '/api/v1/marketing/connections'), [api]);
  const { run, busy } = useRun();
  const test = async (c: Connection) => { await run(async () => { const r = await api.request<ConnectionCheck>('POST', `/api/v1/marketing/connections/${c.id}/test`); if (!r.ok) throw new Error(r.error ?? 'The test failed'); }, `${c.name} answered`); await state.reload(); };
  return (
    <>
      <PageHeader title="Connections" subtitle="A platform shows as connected only after it has answered a real test." />
      <DataState state={state}>{(d) => <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">{d.map((c) => { const [text, tone] = STATE[c.state]; return (
        <li key={c.id} className="card min-w-0 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="font-bold">{c.name}</h2><Badge tone={tone}>{text}</Badge></div>
          <p className="mt-1 text-sm">{c.does}</p>
          {c.note && <p className="mt-2 text-sm text-muted">{c.note}</p>}
          {c.check && <p className="mt-2 break-words text-sm text-muted">{c.check.ok ? `Answered as ${c.check.account}` : `Error: ${c.check.error}`}, {fmtDateTime(c.check.checkedAt)}</p>}
          {c.state === 'NOT_TESTED' && !c.canTest && <p className="mt-2 text-sm text-muted">This provider has no test call. The first email it accepts will show in the campaign.</p>}
          {c.canTest && can('marketing:approve') && <Button className="mt-3" size="sm" variant="secondary" loading={busy} onClick={() => test(c)}>Test connection</Button>}
          {c.state !== 'CONNECTED' && c.state !== 'UNAVAILABLE' && <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold text-secondary">{c.state === 'BY_HAND' ? 'What automatic posting needs' : 'How to set it up'}</summary><ol className="mt-2 list-decimal space-y-1 pl-5">{c.steps.map((s) => <li key={s}>{s}</li>)}{c.missing.length > 0 && <li>Set these on the server, then restart it: {c.missing.map((m) => <code key={m} className="mr-1.5 inline-block break-all rounded bg-line/50 px-1.5 text-xs">{m}</code>)}</li>}</ol></details>}
        </li>); })}</ul>}</DataState>
    </>
  );
}
