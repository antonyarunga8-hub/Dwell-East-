'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ACTIVITY_TYPES, LEAD_TRANSITIONS, LOST_REASONS, suggestNiches, TASK_TYPES, TASK_PRIORITIES, type LeadStage } from '@dwell-east/domain';
import type { Agent } from '@dwell-east/domain';
import { RecordCommission } from '@/components/crm/record-commission';
import { DataState, PageHeader } from '@/components/layout/portal';
import { nicheName, NicheSelect } from '@/components/marketing/pieces';
import { Badge, Button, Field, Input, Modal, Select, Textarea, useToast } from '@/components/ui';
import { errorMessage, fieldErrorsOf, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime, humanise, VIEWING_STATUS_TONE } from '@/lib/site';
import type { ActivityBody, LeadStageChangeBody } from '@dwell-east/validation';

const MANUAL_ACTIVITY = ACTIVITY_TYPES.filter((t) => !['STAGE_CHANGE', 'ASSIGNMENT', 'ENQUIRY', 'VIEWING', 'PAYMENT', 'TASK'].includes(t));

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { api, can } = useSession();
  const toast = useToast();
  const state = useApi(() => api.crm.lead(id), [api, id]);
  const team = useApi(() => api.request<{ agents: Agent[] }>('GET', '/api/v1/agencies/members'), [api], can('lead:assign:agency'));
  const [act, setAct] = useState({ type: 'CALL', summary: '', body: '', customerVisible: false });
  const [actErrors, setActErrors] = useState<Record<string, string>>({});
  const [stageOpen, setStageOpen] = useState<LeadStage | null>(null);
  const [lostReason, setLostReason] = useState<string>('NOT_RESPONSIVE');
  const [stageNote, setStageNote] = useState('');
  const [taskOpen, setTaskOpen] = useState(false);
  const [task, setTask] = useState({ type: 'FOLLOW_UP_CALL', title: '', dueAt: '', priority: 'MEDIUM', notes: '' });
  const [assignTo, setAssignTo] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try { await fn(); toast(ok, 'success'); await state.reload(); return true; } catch (e) { toast(errorMessage(e), 'error'); return false; } finally { setBusy(false); }
  }
  async function logActivity(e: FormEvent) {
    e.preventDefault();
    setActErrors({});
    try {
      await api.crm.logActivity(id, { ...act, type: act.type as ActivityBody['type'], body: act.body || undefined });
      setAct({ ...act, summary: '', body: '' });
      toast('Activity recorded', 'success');
      await state.reload();
    } catch (err) { setActErrors(fieldErrorsOf(err)); toast(errorMessage(err), 'error'); }
  }

  return (
    <DataState state={state}>
      {({ lead, activities, tasks, viewings, properties, assignmentHistory }) => {
        const next = LEAD_TRANSITIONS[lead.stage].filter((s) => s !== lead.stage && s !== 'ASSIGNED');
        const suggested = [...new Set(properties.flatMap(suggestNiches))].slice(0, 3);
        return (
          <>
            <PageHeader
              title={lead.name}
              subtitle={<Link href="/agent/leads" className="underline">All leads</Link>}
              actions={<><Badge tone="mint">{humanise(lead.stage)}</Badge><Badge tone={lead.scoreBand === 'HOT' ? 'red' : lead.scoreBand === 'WARM' ? 'orange' : 'neutral'}>{lead.scoreBand} · {lead.score}</Badge></>}
            />
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="space-y-6">
                <section className="card p-6">
                  <h2 className="text-lg font-bold">Record an activity</h2>
                  <form onSubmit={logActivity} className="mt-4 grid gap-3 md:grid-cols-[160px_1fr]">
                    <Select aria-label="Activity type" value={act.type} onChange={(e) => setAct({ ...act, type: e.target.value })}>{MANUAL_ACTIVITY.map((t) => <option key={t} value={t}>{humanise(t)}</option>)}</Select>
                    <Input aria-label="Summary" placeholder="e.g. Called, discussed budget and move-in date" value={act.summary} onChange={(e) => setAct({ ...act, summary: e.target.value })} />
                    <Textarea aria-label="Details" className="md:col-span-2" rows={3} placeholder="Details (optional)" value={act.body} onChange={(e) => setAct({ ...act, body: e.target.value })} />
                    {(actErrors.summary || actErrors.type) && <p className="text-sm text-danger md:col-span-2">{actErrors.summary ?? actErrors.type}</p>}
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={act.customerVisible} onChange={(e) => setAct({ ...act, customerVisible: e.target.checked })} /> Visible to the customer</label>
                    <div className="md:text-right"><Button type="submit" size="sm">Save activity</Button></div>
                  </form>
                </section>
                <section className="card p-6">
                  <h2 className="text-lg font-bold">Timeline</h2>
                  <ol className="mt-4 space-y-4">
                    {activities.map((a) => (
                      <li key={a.id} className="border-l-2 border-mint pl-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{humanise(a.type)} · {fmtDateTime(a.at)}{a.customerVisible && ' · shared with customer'}</p>
                        <p className="font-medium">{a.summary}</p>
                        {a.body && <p className="whitespace-pre-line text-sm text-muted">{a.body}</p>}
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
              <aside className="space-y-6">
                <section className="card space-y-2 p-5 text-sm">
                  <h2 className="text-lg font-bold">Contact</h2>
                  {lead.phone && <p><a className="font-semibold text-secondary underline" href={`tel:+${lead.phone}`}>+{lead.phone}</a></p>}
                  {lead.email && <p><a className="font-semibold text-secondary underline" href={`mailto:${lead.email}`}>{lead.email}</a></p>}
                  <p className="text-muted">Source: {humanise(lead.source)}{lead.campaign ? ` · ${lead.campaign}` : ''}</p>
                  {lead.lostReason && <p className="text-muted">Lost: {humanise(lead.lostReason)}</p>}
                </section>
                <section className="card p-5 text-sm">
                  <h2 className="text-lg font-bold">Customer type</h2>
                  <p className="mt-1 text-muted">Your choice helps marketing see which audiences become customers.</p>
                  <NicheSelect className="mt-3" aria-label="Customer type" disabled={busy} none="Not classified" value={lead.niche ?? ''} onChange={(v) => run(() => api.request('PUT', `/api/v1/crm/leads/${id}/niche`, { niche: v || null }), 'Customer type saved')} />
                  {!lead.niche && suggested.length > 0 && <p className="mt-3">Suggested from the homes they asked about: {suggested.map((n) => <button key={n} className="mr-2 font-semibold text-secondary underline" disabled={busy} onClick={() => run(() => api.request('PUT', `/api/v1/crm/leads/${id}/niche`, { niche: n }), 'Customer type saved')}>{nicheName(n)}</button>)}</p>}
                </section>
                {next.length > 0 && (
                  <section className="card p-5">
                    <h2 className="text-lg font-bold">Move stage</h2>
                    <div className="mt-3 flex flex-wrap gap-2">{next.map((s) => <Button key={s} size="sm" variant={s === 'LOST' ? 'ghost' : 'secondary'} onClick={() => { setStageNote(''); setStageOpen(s); }}>{humanise(s)}</Button>)}</div>
                  </section>
                )}
                {lead.stage === 'CONVERTED' && (can('commission:manage:agency') || can('commission:manage:any')) && <RecordCommission leadId={id} />}
                {can('lead:assign:agency') && team.data && (
                  <section className="card p-5">
                    <h2 className="text-lg font-bold">Assignment</h2>
                    <div className="mt-3 flex gap-2">
                      <Select aria-label="Assign to" value={assignTo} onChange={(e) => setAssignTo(e.target.value)}>
                        <option value="">Choose agent…</option>
                        {team.data.agents.filter((a) => a.active).map((a) => <option key={a.id} value={a.id}>{a.displayName}{a.id === lead.assignedAgentId ? ' (current)' : ''}</option>)}
                      </Select>
                      <Button size="sm" disabled={!assignTo || busy} onClick={() => run(() => api.crm.assign(id, { agentId: assignTo, reason: 'Manual reassignment' }), 'Lead reassigned')}>Assign</Button>
                    </div>
                    <ul className="mt-3 space-y-1 text-xs text-muted">{assignmentHistory.map((h, i) => <li key={i}>{fmtDateTime(h.at)} — {h.reason}</li>)}</ul>
                  </section>
                )}
                <section className="card p-5">
                  <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Tasks</h2><Button size="sm" variant="ghost" onClick={() => setTaskOpen(true)}>+ Add</Button></div>
                  <ul className="mt-3 space-y-2">
                    {tasks.map((t) => (
                      <li key={t.id} className="flex items-start justify-between gap-2 text-sm">
                        <span className={t.status === 'DONE' ? 'line-through opacity-60' : ''}>{t.title}<span className="block text-xs text-muted">Due {fmtDateTime(t.dueAt)}</span></span>
                        {t.status !== 'DONE' && t.status !== 'CANCELLED' && <Button size="sm" variant="ghost" onClick={() => run(() => api.crm.updateTask(t.id, { status: 'DONE' }), 'Task completed')}>Done</Button>}
                      </li>
                    ))}
                    {tasks.length === 0 && <li className="text-sm text-muted">No tasks.</li>}
                  </ul>
                </section>
                {viewings.length > 0 && (
                  <section className="card p-5">
                    <h2 className="text-lg font-bold">Viewings</h2>
                    <ul className="mt-3 space-y-2 text-sm">{viewings.map((v) => <li key={v.id} className="flex justify-between gap-2"><span>{fmtDateTime(v.startsAt)}</span><Badge tone={VIEWING_STATUS_TONE[v.status]}>{humanise(v.status)}</Badge></li>)}</ul>
                    <Link href="/agent/viewings" className="mt-2 inline-block text-sm font-semibold text-secondary">Manage in calendar →</Link>
                  </section>
                )}
                {properties.length > 0 && (
                  <section className="card p-5">
                    <h2 className="text-lg font-bold">Interested in</h2>
                    <ul className="mt-3 space-y-2 text-sm">{properties.map((p) => <li key={p.id}><Link href={`/property/${p.slug}`} className="underline">{p.title}</Link> <span className="text-muted">({p.reference})</span></li>)}</ul>
                  </section>
                )}
              </aside>
            </div>

            <Modal open={!!stageOpen} onClose={() => setStageOpen(null)} title={`Move to ${stageOpen ? humanise(stageOpen) : ''}`}>
              {stageOpen === 'LOST' && <Field label="Reason">{(p) => <Select {...p} value={lostReason} onChange={(e) => setLostReason(e.target.value)}>{LOST_REASONS.map((r) => <option key={r} value={r}>{humanise(r)}</option>)}</Select>}</Field>}
              <div className="mt-3"><Field label="Note (optional)">{(p) => <Textarea {...p} value={stageNote} onChange={(e) => setStageNote(e.target.value)} />}</Field></div>
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setStageOpen(null)}>Cancel</Button>
                <Button loading={busy} onClick={async () => { if (stageOpen && (await run(() => api.crm.changeStage(id, { to: stageOpen, lostReason: stageOpen === 'LOST' ? (lostReason as LeadStageChangeBody['lostReason']) : undefined, note: stageNote || undefined }), 'Stage updated'))) setStageOpen(null); }}>Confirm</Button>
              </div>
            </Modal>
            <Modal open={taskOpen} onClose={() => setTaskOpen(false)} title="New task">
              <div className="space-y-3">
                <Field label="Type">{(p) => <Select {...p} value={task.type} onChange={(e) => setTask({ ...task, type: e.target.value })}>{TASK_TYPES.map((t) => <option key={t} value={t}>{humanise(t)}</option>)}</Select>}</Field>
                <Field label="Title">{(p) => <Input {...p} value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} />}</Field>
                <Field label="Due">{(p) => <Input {...p} type="datetime-local" value={task.dueAt} onChange={(e) => setTask({ ...task, dueAt: e.target.value })} />}</Field>
                <Field label="Priority">{(p) => <Select {...p} value={task.priority} onChange={(e) => setTask({ ...task, priority: e.target.value })}>{TASK_PRIORITIES.map((t) => <option key={t} value={t}>{humanise(t)}</option>)}</Select>}</Field>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setTaskOpen(false)}>Cancel</Button>
                <Button loading={busy} disabled={!task.title || !task.dueAt} onClick={async () => {
                  if (await run(() => api.request('POST', '/api/v1/crm/tasks', { leadId: id, type: task.type, title: task.title, priority: task.priority, dueAt: new Date(task.dueAt).toISOString(), notes: task.notes || undefined }), 'Task created')) setTaskOpen(false);
                }}>Create task</Button>
              </div>
            </Modal>
          </>
        );
      }}
    </DataState>
  );
}
