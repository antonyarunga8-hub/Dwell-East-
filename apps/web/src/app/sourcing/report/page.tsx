'use client';

import { DataState, PageHeader } from '@/components/layout/portal';
import { EmptyState } from '@/components/ui';
import { useSession } from '@/lib/session';
import { humanise } from '@/lib/site';
import { useApi } from '@/lib/use-api';

type Tally = Record<string, { total: number; converted: number }>;
type Report = { total: number; byStage: Tally; byChannel: Tally; overdueFollowUps: number; unassigned: number };

export default function SourcingReportPage() {
  const { api } = useSession();
  const state = useApi(() => api.request<Report>('GET', '/api/v1/sourcing/report'), [api]);
  return (
    <>
      <PageHeader title="Sourcing report" subtitle="Counted from your recorded opportunities." />
      <DataState state={state} empty={(d) => (d.total ? null : <EmptyState title="Nothing to report yet" body="Figures appear once the first opportunity is recorded." />)}>
        {(d) => (
          <>
            <dl className="grid gap-4 sm:grid-cols-3">{([['Opportunities', d.total], ['Unassigned', d.unassigned], ['Overdue follow-ups', d.overdueFollowUps]] as const).map(([k, v]) => <div key={k} className="card p-5"><dt className="text-sm text-muted">{k}</dt><dd className="mt-1 text-3xl font-extrabold">{v}</dd></div>)}</dl>
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              {([['By stage', d.byStage, false], ['By source', d.byChannel, true]] as const).map(([title, rows, converted]) => (
                <section key={title} aria-label={title} tabIndex={0} className="card overflow-x-auto p-5"><h2 className="text-lg font-bold">{title}</h2>
                  <table className="mt-3 w-full text-left text-sm"><thead className="text-muted"><tr><th className="py-2">{converted ? 'Source' : 'Stage'}</th><th className="py-2 pl-3 text-right">Total</th>{converted && <th className="py-2 pl-3 text-right">Became listings</th>}</tr></thead>
                    <tbody>{Object.entries(rows).sort((a, b) => b[1].total - a[1].total).map(([k, v]) => <tr key={k} className="border-t border-line"><td className="py-2">{humanise(k)}</td><td className="py-2 pl-3 text-right">{v.total}</td>{converted && <td className="py-2 pl-3 text-right">{v.converted}</td>}</tr>)}</tbody></table>
                </section>
              ))}
            </div>
          </>
        )}
      </DataState>
    </>
  );
}
