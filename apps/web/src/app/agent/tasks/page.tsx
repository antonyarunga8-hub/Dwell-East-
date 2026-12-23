'use client';

import Link from 'next/link';
import { useState } from 'react';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, cx, EmptyState, Tabs, useToast } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime, humanise } from '@/lib/site';
import type { TaskUpdateBody } from '@dwell-east/validation';

export default function TasksPage() {
  const { api, can } = useSession();
  const toast = useToast();
  const [scope, setScope] = useState<'mine' | 'agency'>('mine');
  const [show, setShow] = useState<'open' | 'done'>('open');
  const state = useApi(() => api.crm.tasks({ scope }), [api, scope]);
  async function set(id: string, status: NonNullable<TaskUpdateBody['status']>) {
    try { await api.crm.updateTask(id, { status }); await state.reload(); } catch (e) { toast(errorMessage(e), 'error'); }
  }
  const now = Date.now();
  return (
    <>
      <PageHeader title="Tasks" subtitle="Follow-ups created by you and by automation (e.g. after each viewing)." actions={can('task:manage:agency') && <Tabs value={scope} onChange={setScope} items={[{ value: 'mine', label: 'Mine' }, { value: 'agency', label: 'Agency' }]} />} />
      <div className="mb-4"><Tabs value={show} onChange={setShow} items={[{ value: 'open', label: 'Open' }, { value: 'done', label: 'Completed' }]} /></div>
      <DataState state={state}>
        {(all) => {
          const d = all.filter((t) => (show === 'open' ? t.status === 'OPEN' || t.status === 'IN_PROGRESS' : t.status === 'DONE' || t.status === 'CANCELLED')).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
          if (!d.length) return <EmptyState title={show === 'open' ? 'Nothing due' : 'No completed tasks'} body="Tasks linked to leads appear here." />;
          return (
            <ul className="space-y-2">
              {d.map((t) => {
                const overdue = show === 'open' && new Date(t.dueAt).getTime() < now;
                return (
                  <li key={t.id} className={cx('card flex flex-wrap items-center justify-between gap-3 p-4', overdue && 'border-danger/40')}>
                    <div>
                      <p className="font-semibold">{t.title}</p>
                      <p className={cx('text-sm', overdue ? 'font-semibold text-danger' : 'text-muted')}>{overdue ? 'Overdue · ' : ''}Due {fmtDateTime(t.dueAt)} · {humanise(t.type)}{t.leadId && <> · <Link className="underline" href={`/agent/leads/${t.leadId}`}>Open lead</Link></>}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={t.priority === 'URGENT' ? 'red' : t.priority === 'HIGH' ? 'orange' : 'neutral'}>{humanise(t.priority)}</Badge>
                      {show === 'open' ? (
                        <>
                          {t.status === 'OPEN' && <Button size="sm" variant="ghost" onClick={() => set(t.id, 'IN_PROGRESS')}>Start</Button>}
                          <Button size="sm" onClick={() => set(t.id, 'DONE')}>Complete</Button>
                        </>
                      ) : <Badge>{humanise(t.status)}</Badge>}
                    </div>
                  </li>
                );
              })}
            </ul>
          );
        }}
      </DataState>
    </>
  );
}
