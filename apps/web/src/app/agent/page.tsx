'use client';

import Link from 'next/link';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, EmptyState } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime, humanise, VIEWING_STATUS_TONE } from '@/lib/site';

function Stat({ label, value, href, tone }: { label: string; value: string | number; href: string; tone?: string }) {
  return (
    <Link href={href} className={`card p-5 transition hover:border-secondary ${tone ?? ''}`}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-extrabold">{value}</p>
    </Link>
  );
}

export default function AgentDashboard() {
  const { api, me } = useSession();
  const state = useApi(() => api.crm.dashboard(), [api]);
  return (
    <>
      <PageHeader title="Dashboard" subtitle={`Welcome back, ${me?.profile.displayName.split(' ')[0] ?? ''}. Figures come from your live records.`} />
      {!me?.profile.agentId && <p className="mb-6 rounded-2xl bg-accent-soft p-4">Your agent profile is not active yet. Some features will be available once it is approved.</p>}
      <DataState state={state}>
        {(d) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Stat label="New leads" value={d.newLeads} href="/agent/leads?stage=ASSIGNED" tone={d.newLeads ? 'bg-accent-soft/50' : ''} />
              <Stat label="Open leads" value={d.openLeads} href="/agent/leads" />
              <Stat label="Overdue tasks" value={d.overdueTasks} href="/agent/tasks" tone={d.overdueTasks ? 'border-danger/40' : ''} />
              <Stat label="Conversion rate" value={d.conversionRate == null ? '—' : `${Math.round(d.conversionRate * 100)}%`} href="/agent/leads?stage=CONVERTED" />
            </div>
            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
              <section className="card p-6">
                <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Upcoming viewings</h2><Link href="/agent/viewings" className="text-sm font-semibold text-secondary">Calendar →</Link></div>
                {d.upcomingViewings.length === 0 ? <p className="mt-4 text-muted">No upcoming viewings.</p> : (
                  <ul className="mt-4 divide-y divide-line">
                    {d.upcomingViewings.map((v) => (
                      <li key={v.id} className="flex items-center justify-between gap-3 py-3">
                        <div><p className="font-semibold">{v.customerName}</p><p className="text-sm text-muted">{fmtDateTime(v.startsAt)}</p></div>
                        <Badge tone={VIEWING_STATUS_TONE[v.status]}>{humanise(v.status)}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="card p-6">
                <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Listings</h2><Link href="/agent/listings" className="text-sm font-semibold text-secondary">Manage →</Link></div>
                {Object.keys(d.listingsByStatus).length === 0 ? (
                  <EmptyState title="No listings yet" body="Add your first property for review." action={<Link href="/agent/listings/new" className="rounded-full bg-primary px-5 py-2.5 font-semibold text-on-primary">Add a listing</Link>} />
                ) : (
                  <ul className="mt-4 space-y-2">
                    {Object.entries(d.listingsByStatus).map(([s, n]) => <li key={s} className="flex justify-between"><span>{humanise(s)}</span><span className="font-semibold">{n}</span></li>)}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </DataState>
    </>
  );
}
