'use client';

import Link from 'next/link';
import { PageHeader } from '@/components/layout/portal';
import { Badge, Button } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime } from '@/lib/site';

export default function AccountOverview() {
  const { me, api, signOut, can } = useSession();
  const viewings = useApi(() => api.me.viewings(), [api]);
  const notes = useApi(() => api.me.notifications(), [api]);
  const upcoming = (viewings.data ?? []).filter((v) => ['REQUESTED', 'CONFIRMED', 'RESCHEDULE_PROPOSED'].includes(v.status) && new Date(v.startsAt) > new Date()).slice(0, 3);
  const unread = (notes.data ?? []).filter((n) => !n.readAt).length;
  return (
    <>
      <PageHeader title={`Hello, ${me?.profile.displayName.split(' ')[0] ?? ''}`} subtitle="Your homes, conversations and viewings in one place." actions={<Button variant="ghost" onClick={() => void signOut()}>Sign out</Button>} />
      {me?.profile.status === 'DELETION_REQUESTED' && <p role="alert" className="mb-6 rounded-2xl bg-accent-soft p-4">Your account deletion request is being processed.</p>}
      <div className="grid gap-4 md:grid-cols-3">
        <Link href="/account/viewings" className="card p-6 hover:border-secondary">
          <p className="text-sm text-muted">Upcoming viewings</p>
          <p className="mt-1 text-4xl font-extrabold">{viewings.loading ? '…' : upcoming.length}</p>
        </Link>
        <Link href="/account/notifications" className="card p-6 hover:border-secondary">
          <p className="text-sm text-muted">Unread notifications</p>
          <p className="mt-1 text-4xl font-extrabold">{notes.loading ? '…' : unread}</p>
        </Link>
        <Link href="/account/saved" className="card bg-mint/40 p-6 hover:border-secondary">
          <p className="text-sm text-muted">Saved homes</p>
          <p className="mt-1 font-semibold text-primary">View your shortlist →</p>
        </Link>
      </div>
      {upcoming.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold">Next up</h2>
          <ul className="mt-4 space-y-3">
            {upcoming.map((v) => (
              <li key={v.id} className="card flex items-center justify-between gap-4 p-5">
                <div><p className="font-semibold">{v.property?.title ?? 'Property'}</p><p className="text-sm text-muted">{fmtDateTime(v.startsAt)}</p></div>
                <Badge tone={v.status === 'CONFIRMED' ? 'green' : 'orange'}>{v.status === 'CONFIRMED' ? 'Confirmed' : v.status === 'RESCHEDULE_PROPOSED' ? 'New time proposed' : 'Awaiting agent'}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!me?.profile.agentId && !can('lead:read:own') && (
        <section className="card mt-10 flex flex-wrap items-center justify-between gap-4 p-6">
          <div><h2 className="text-lg font-bold">Are you an agent?</h2><p className="text-muted">List properties and manage leads with Dwell East.</p></div>
          <Link href="/for-agents" className="rounded-full border border-line px-5 py-2.5 font-semibold hover:border-secondary">Learn more</Link>
        </section>
      )}
    </>
  );
}
