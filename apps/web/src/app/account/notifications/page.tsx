'use client';

import Link from 'next/link';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Button, cx, EmptyState } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime } from '@/lib/site';

export default function NotificationsPage() {
  const { api } = useSession();
  const state = useApi(() => api.me.notifications(), [api]);
  const unread = (state.data ?? []).filter((n) => !n.readAt).map((n) => n.id);
  async function markAll() {
    await api.me.markNotificationsRead(unread);
    await state.reload();
  }
  return (
    <>
      <PageHeader title="Notifications" actions={unread.length > 0 && <Button variant="secondary" size="sm" onClick={markAll}>Mark all as read</Button>} />
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="You're all caught up" body="Updates about your enquiries, viewings and payments appear here." />)}>
        {(d) => (
          <ul className="space-y-2">
            {d.map((n) => {
              const inner = (
                <>
                  <p className={cx('font-semibold', !n.readAt && 'text-primary')}>{!n.readAt && <span className="mr-2 inline-block size-2 rounded-full bg-accent align-middle" aria-label="Unread" />}{n.title}</p>
                  <p className="text-muted">{n.body}</p>
                  <p className="mt-1 text-xs text-muted">{fmtDateTime(n.createdAt)}</p>
                </>
              );
              return (
                <li key={n.id} className="card p-4">
                  {n.link ? <Link href={n.link} onClick={() => !n.readAt && void api.me.markNotificationsRead([n.id])} className="block">{inner}</Link> : inner}
                </li>
              );
            })}
          </ul>
        )}
      </DataState>
    </>
  );
}
