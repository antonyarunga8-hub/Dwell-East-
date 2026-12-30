'use client';

import Link from 'next/link';
import { ACCOUNT_ROLE_POWERS, MARKETING_RESPONSIBILITIES, ROLE_MANUAL, type MarketingResponsibility } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, Select } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

type Person = { uid: string; name: string };
type Row = { id: MarketingResponsibility; title: string; summary: string; people: Person[] };
export default function ResponsibilitiesPage() {
  const { api, can } = useSession();
  const state = useApi(() => api.request<Row[]>('GET', '/api/v1/marketing/responsibilities'), [api]);
  const team = useApi(() => api.request<{ people: Person[] }>('GET', '/api/v1/marketing/team'), [api]);
  const { run, busy } = useRun();
  const save = (r: Row, uids: string[]) => run(async () => state.setData(await api.request<Row[]>('PUT', `/api/v1/marketing/responsibilities/${r.id}`, { assigneeUids: uids })), 'Responsibility updated');
  const manage = can('marketing:approve');
  return (
    <>
      <PageHeader title="Responsibilities" subtitle="Who does what in marketing. One person can hold several, and tasks go to the first person listed." />
      {team.data && !team.data.people.length && <p className="mb-5 rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent-ink">Nobody has a marketing role yet. An administrator can give real staff accounts one in <Link className="underline" href="/admin/users">Users &amp; roles</Link>.</p>}
      <DataState state={state}>{(d) => <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">{d.map((r) => {
        const free = (team.data?.people ?? []).filter((p) => !r.people.some((x) => x.uid === p.uid));
        return (
          <li key={r.id} className="card p-5">
            <div className="flex items-start justify-between gap-3"><h2 className="font-bold">{r.title}</h2>{!r.people.length && <Badge tone="orange">Nobody assigned</Badge>}</div>
            <p className="mt-1 text-sm text-muted">{r.summary}</p>
            <Manual id={r.id} />
            {r.people.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{r.people.map((p) => <li key={p.uid} className="flex items-center gap-2 rounded-full bg-mint/60 px-3 py-1 text-sm">{p.name}{manage && <button disabled={busy} aria-label={`Remove ${p.name} from ${r.title}`} onClick={() => save(r, r.people.filter((x) => x.uid !== p.uid).map((x) => x.uid))}>✕</button>}</li>)}</ul>}
            {manage && free.length > 0 && <Select aria-label={`Assign ${r.title}`} className="mt-3" disabled={busy} value="" onChange={(e) => e.target.value && save(r, [...r.people.map((x) => x.uid), e.target.value])}><option value="">Assign someone</option>{free.map((p) => <option key={p.uid} value={p.uid}>{p.name}</option>)}</Select>}
          </li>
        );
      })}</ul>}</DataState>
    </>
  );
}

const List = ({ name, items }: { name: string; items: readonly string[] }) => <div><h3 className="font-semibold">{name}</h3><ul className="list-disc pl-5 text-muted">{items.map((x) => <li key={x}>{x}</li>)}</ul></div>;
function Manual({ id }: { id: MarketingResponsibility }) {
  const { api } = useSession();
  const { run, busy } = useRun();
  const m = ROLE_MANUAL[id];
  const name = (x: MarketingResponsibility | 'PLATFORM_ADMIN' | null) => (!x ? 'The business owner' : x === 'PLATFORM_ADMIN' ? 'A platform administrator' : MARKETING_RESPONSIBILITIES[x].title);
  const add = (t: (typeof m.templates)[number]) => run(() => api.request('POST', '/api/v1/marketing/tasks', { title: t.title, notes: t.notes, deliverable: t.deliverable, priority: t.priority, responsibility: id, dueAt: new Date(Date.now() + t.dueInDays * 86400_000).toISOString() }), 'Task added');
  return (
    <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold text-secondary">Role description</summary>
      <div className="mt-3 space-y-4">
        <p>{m.purpose}</p>
        <p className="text-muted">Reports to: {name(m.reportsTo)}. Problems go to: {name(m.escalatesTo)}.</p>
        <List name="Responsibilities" items={m.duties} /><List name="Skills" items={m.skills} /><List name="Hands over" items={m.deliverables} /><List name="May approve" items={m.mayApprove} /><List name="Measured by" items={m.measures} />
        <List name={`Permissions, with the ${m.accountRole === 'MARKETING_MANAGER' ? 'marketing manager' : 'marketing specialist'} account role`} items={ACCOUNT_ROLE_POWERS[m.accountRole]} />
        <div><h3 className="font-semibold">Ready-made tasks</h3><ul className="divide-y divide-line">{m.templates.map((t) => <li key={t.title} className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="min-w-0 flex-1">{t.title}<span className="block text-muted">Due in {t.dueInDays} days. Hand over: {t.deliverable}</span></span><Button size="sm" variant="secondary" loading={busy} onClick={() => add(t)}>Add task</Button></li>)}</ul></div>
      </div>
    </details>
  );
}
