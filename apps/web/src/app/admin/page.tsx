'use client';

import { DataState, PageHeader } from '@/components/layout/portal';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime } from '@/lib/site';

type Report = Record<string, number | string | null>;
const ROWS: [string, string][] = [
  ['users', 'Registered users'], ['activeAgencies', 'Active agencies'], ['activeAgents', 'Active agents'], ['availableListings', 'Available listings'],
  ['pendingReview', 'Listings awaiting review'], ['leads', 'Leads (all time)'], ['converted', 'Converted leads'], ['lost', 'Lost leads'],
  ['viewings', 'Viewings (all time)'], ['payments', 'Payments'], ['successfulPayments', 'Confirmed payments'], ['paymentsNeedingReconciliation', 'Payments needing reconciliation'],
];

export default function AdminOverview() {
  const { api, can } = useSession();
  const state = useApi(() => api.request<Report>('GET', '/api/v1/admin/reports'), [api], can('reports:platform'));
  if (!can('reports:platform')) return <PageHeader title="Admin" subtitle="Choose a section from the menu." />;
  return (
    <>
      <PageHeader title="Platform overview" subtitle="Counts computed from live records — no estimates." />
      <DataState state={state}>
        {(r) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {ROWS.map(([k, label]) => (
                <div key={k} className={`card p-5 ${k === 'paymentsNeedingReconciliation' && Number(r[k]) > 0 ? 'border-warning' : ''} ${k === 'pendingReview' && Number(r[k]) > 0 ? 'bg-accent-soft/40' : ''}`}>
                  <p className="text-sm text-muted">{label}</p>
                  <p className="mt-1 text-3xl font-extrabold">{r[k] ?? 0}</p>
                </div>
              ))}
              <div className="card p-5"><p className="text-sm text-muted">Lead conversion</p><p className="mt-1 text-3xl font-extrabold">{r.conversionRate == null ? '—' : `${Math.round(Number(r.conversionRate) * 100)}%`}</p></div>
            </div>
            <p className="mt-4 text-xs text-muted">Generated {fmtDateTime(String(r.generatedAt))}</p>
          </>
        )}
      </DataState>
    </>
  );
}
