'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { MARKETING_RESPONSIBILITIES, MARKETING_RESPONSIBILITY_KEYS, type Campaign, type MarketingTask } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Comments } from '@/components/marketing/pieces';
import { Badge, Button, EmptyState, Field, Input, Modal, Select, Tabs, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDateTime, humanise, TASK_TONE } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

type Person = { uid: string; name: string };
type View = 'open' | 'mine' | 'finished';
export default function MarketingTasksPage() {
  const { api, me } = useSession();
  const [view, setView] = useState<View>('open');
  const [adding, setAdding] = useState(false);
  const state = useApi(() => api.request<MarketingTask[]>('GET', '/api/v1/marketing/tasks', undefined, { open: String(view !== 'finished') }), [api, view === 'finished']);
  const team = useApi(() => api.request<{ people: Person[] }>('GET', '/api/v1/marketing/team'), [api]);
  const campaigns = useApi(() => api.request<Campaign[]>('GET', '/api/v1/marketing/campaigns'), [api]);
  return (
    <>
      <PageHeader title="Tasks" subtitle="Work for the marketing team, including tasks automation adds." actions={<><Tabs value={view} onChange={setView} items={[{ value: 'open', label: 'Open' }, { value: 'mine', label: 'Mine' }, { value: 'finished', label: 'Finished' }]} /><Button onClick={() => setAdding(true)}>Add task</Button></>} />
      <DataState state={state}>{(all) => {
        const d = view === 'mine' ? all.filter((t) => t.assigneeUid === me?.profile.uid) : all;
        return d.length ? <ul className="space-y-2">{d.map((t) => <Task key={t.id} t={t} people={team.data?.people ?? []} before={all.filter((x) => t.dependsOn?.includes(x.id))} campaign={campaigns.data?.find((c) => c.id === t.campaignId)} reload={state.reload} />)}</ul>
          : <EmptyState title={view === 'finished' ? 'No finished tasks' : view === 'mine' ? 'You have no open tasks' : 'No open tasks'} body={view === 'finished' ? 'Tasks appear here when they are done or cancelled.' : 'Add a task, or wait for automation to add one when a listing is approved or a campaign ends.'} />;
      }}</DataState>
      <Modal open={adding} onClose={() => setAdding(false)} title="Add task" wide>{adding && <TaskForm others={(state.data ?? []).filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS')} people={team.data?.people ?? []} campaigns={campaigns.data ?? []} onDone={() => { setAdding(false); void state.reload(); }} />}</Modal>
    </>
  );
}

function Task({ t, before, people, campaign, reload }: { t: MarketingTask; /** Open tasks to finish first. */ before: MarketingTask[]; people: Person[]; campaign?: Campaign; reload: () => Promise<void> }) {
  const { api, me, can } = useSession();
  const { run, busy } = useRun();
  const update = async (body: object, ok: string) => { if (await run(() => api.request('PUT', `/api/v1/marketing/tasks/${t.id}`, body), ok)) await reload(); };
  const open = t.status === 'OPEN' || t.status === 'IN_PROGRESS';
  const mine = can('marketing:approve') || !t.assigneeUid || [t.assigneeUid, t.createdBy].includes(me?.profile.uid ?? '');
  const [talk, setTalk] = useState(false);
  const late = open && new Date(t.dueAt) < new Date();
  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><p className="font-semibold">{t.title}</p><p className="text-sm text-muted">Due {fmtDateTime(t.dueAt)}{late && <span className="font-semibold text-danger"> · overdue</span>} · {humanise(t.priority)} priority{t.responsibility ? ` · ${MARKETING_RESPONSIBILITIES[t.responsibility].title}` : ''}{t.createdBy === 'system' ? ' · added by automation' : ''}</p>{campaign && <Link className="text-sm text-secondary underline" href={`/marketing/campaigns/${campaign.id}`}>{campaign.name}</Link>}</div>
        <Badge tone={TASK_TONE[t.status]}>{humanise(t.status)}</Badge>
      </div>
      {t.notes && <p className="mt-2 whitespace-pre-wrap text-sm">{t.notes}</p>}
      {t.deliverable && <p className="mt-2 text-sm"><span className="font-semibold">What to hand over:</span> {t.deliverable}</p>}
      {open && before.length > 0 && <p className="mt-2 text-sm text-accent-ink">First finish {before.map((x) => `“${x.title}”`).join(', ')}.</p>}
      {open && t.title.startsWith('Choose a listing') && <Link className="mt-2 inline-block text-sm font-semibold text-secondary underline" href={`/marketing/calendar?promote=1&task=${t.id}&date=${encodeURIComponent(t.dueAt)}`}>Promote a listing</Link>}
      {mine ? <div className="mt-3 flex flex-wrap items-center gap-2">
        <Select aria-label={`Who does “${t.title}”`} className="w-full sm:w-auto" disabled={busy || !open} value={t.assigneeUid ?? ''} onChange={(e) => update({ assigneeUid: e.target.value || null }, 'Task assigned')}><option value="">No owner</option>{t.assigneeUid && !people.some((p) => p.uid === t.assigneeUid) && <option value={t.assigneeUid}>{t.assigneeUid === me?.profile.uid ? 'Me' : 'Former team member'}</option>}{people.map((p) => <option key={p.uid} value={p.uid}>{p.name}</option>)}</Select>
        {t.status === 'OPEN' && <Button size="sm" variant="secondary" loading={busy} onClick={() => update({ status: 'IN_PROGRESS' }, 'Task started')}>Start</Button>}
        {open && <><Button size="sm" loading={busy} onClick={() => update({ status: 'DONE' }, 'Task done')}>Mark done</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => update({ status: 'CANCELLED' }, 'Task cancelled')}>Cancel task</Button></>}
        {!open && <Button size="sm" variant="ghost" disabled={busy} onClick={() => update({ status: 'OPEN' }, 'Task reopened')}>Reopen</Button>}
      </div> : <p className="mt-2 text-sm text-muted">With {people.find((p) => p.uid === t.assigneeUid)?.name ?? 'another team member'}</p>}
      <div className="mt-3 text-sm">{talk ? <Comments kind="marketing_task" id={t.id} /> : <button className="font-semibold text-secondary underline" onClick={() => setTalk(true)}>Comments</button>}</div>
    </li>
  );
}

function TaskForm({ others, people, campaigns, onDone }: { others: MarketingTask[]; people: Person[]; campaigns: Campaign[]; onDone: () => void }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const [f, setF] = useState({ title: '', notes: '', campaignId: '', responsibility: '', assigneeUid: '', priority: 'MEDIUM', due: '', deliverable: '', after: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  async function save(e: FormEvent) {
    e.preventDefault();
    if (await run(() => api.request('POST', '/api/v1/marketing/tasks', { title: f.title, notes: f.notes.trim() || null, campaignId: f.campaignId || null, responsibility: f.responsibility || null, assigneeUid: f.assigneeUid || null, priority: f.priority, dueAt: f.due ? `${f.due}:00+03:00` : '', deliverable: f.deliverable.trim() || null, dependsOn: f.after ? [f.after] : [] }), 'Task added')) onDone();
  }
  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2"><Field label="What needs doing?" error={errors.title}>{(p) => <Input {...p} value={f.title} onChange={set('title')} />}</Field></div>
      <Field label="Responsibility" hint="Goes to whoever holds it, unless you choose a person">{(p) => <Select {...p} value={f.responsibility} onChange={set('responsibility')}><option value="">None</option>{MARKETING_RESPONSIBILITY_KEYS.map((k) => <option key={k} value={k}>{MARKETING_RESPONSIBILITIES[k].title}</option>)}</Select>}</Field>
      <Field label="Person">{(p) => <Select {...p} value={f.assigneeUid} onChange={set('assigneeUid')}><option value="">{f.responsibility ? 'Whoever holds the responsibility' : 'Me'}</option>{people.map((x) => <option key={x.uid} value={x.uid}>{x.name}</option>)}</Select>}</Field>
      <Field label="Due (Nairobi time)" error={errors.dueAt && 'Choose a date and time'}>{(p) => <Input {...p} type="datetime-local" value={f.due} onChange={set('due')} />}</Field>
      <Field label="Priority">{(p) => <Select {...p} value={f.priority} onChange={set('priority')}>{['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((x) => <option key={x} value={x}>{humanise(x)}</option>)}</Select>}</Field>
      <div className="sm:col-span-2"><Field label="Campaign (optional)">{(p) => <Select {...p} value={f.campaignId} onChange={set('campaignId')}><option value="">None</option>{campaigns.filter((c) => c.status !== 'ARCHIVED').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field></div>
      <Field label="What to hand over (optional)" error={errors.deliverable}>{(p) => <Input {...p} value={f.deliverable} onChange={set('deliverable')} />}</Field>
      <Field label="Do this after (optional)">{(p) => <Select {...p} value={f.after} onChange={set('after')}><option value="">No other task</option>{others.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</Select>}</Field>
      <div className="sm:col-span-2"><Field label="Notes (optional)">{(p) => <Textarea {...p} rows={3} value={f.notes} onChange={set('notes')} />}</Field></div>
      <div className="text-right sm:col-span-2"><Button type="submit" loading={busy}>Add task</Button></div>
    </form>
  );
}
