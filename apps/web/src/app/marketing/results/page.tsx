'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { AcquisitionType, CampaignStatus } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { ResultCards, type Results } from '@/components/marketing/results';
import { Badge, EmptyState } from '@/components/ui';
import { PeriodPicker } from '@/components/ui/period';
import { useSession } from '@/lib/session';
import { fmtMoneyMinor, humanise, MARKETING_TONE } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { lastDays } from '@/lib/use-run';

type Row = { key: string; leads: number; qualified: number; converted: number };
type Report = { truncated: boolean; totals: Results; byAcquisition: Row[]; bySource: Row[]; campaigns: (Results & { id: string; name: string; status: CampaignStatus; budgetMinor: number })[] };
const ACQUISITION: Record<AcquisitionType, string> = { PAID: 'Paid ads', ORGANIC: 'Search engines', EMAIL: 'Email', REFERRAL: 'Other sites and links', UNKNOWN: 'Not known' };

export default function MarketingResultsPage() {
  const { api } = useSession();
  const [period, setPeriod] = useState(() => lastDays(30));
  const state = useApi(() => api.request<Report>('GET', '/api/v1/marketing/report', undefined, { ...period }), [api, period.from, period.to]);
  return (
    <>
      <PageHeader title="Results" subtitle="Leads created in this period and what became of them." actions={<PeriodPicker value={period} onChange={setPeriod} />} />
      <p className="mb-5 rounded-2xl bg-mint/40 px-4 py-3 text-sm">These figures come from Dwell East’s own leads, commission and the spend you record.</p>
      <DataState state={state}>
        {(d) => (
          <>
            {d.truncated && <p role="alert" className="mb-4 text-sm text-danger">There is more data than this report can read. Choose a shorter period.</p>}
            <ResultCards r={d.totals} />
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Breakdown title="How people found us" rows={d.byAcquisition} label={(k) => ACQUISITION[k as AcquisitionType]} />
              <Breakdown title="How they got in touch" rows={d.bySource} label={humanise} />
            </div>
            <PlatformFigures period={period} />
            <h2 className="mb-3 mt-8 text-xl font-bold">Campaigns</h2>
            {d.campaigns.length ? (
              <div role="region" aria-label="Results table" tabIndex={0} className="card overflow-x-auto"><table className="w-full text-left text-sm">
                <thead className="border-b border-line text-muted"><tr><th className="p-3">Campaign</th><th className="p-3 text-right">Leads</th><th className="p-3 text-right">Qualified</th><th className="p-3 text-right">Customers</th><th className="p-3 text-right">Spend / budget</th><th className="p-3 text-right">Commission</th></tr></thead>
                <tbody>{d.campaigns.map((c) => <tr key={c.id} className="border-b border-line/60 last:border-0"><td className="p-3"><Link className="font-semibold hover:underline" href={`/marketing/campaigns/${c.id}`}>{c.name}</Link> <Badge tone={MARKETING_TONE[c.status]}>{humanise(c.status)}</Badge></td><td className="p-3 text-right">{c.leads}</td><td className="p-3 text-right">{c.qualified}</td><td className="p-3 text-right">{c.converted}</td><td className="p-3 text-right">{fmtMoneyMinor(c.spendMinor)} / {fmtMoneyMinor(c.budgetMinor)}</td><td className="p-3 text-right">{fmtMoneyMinor(c.revenueMinor)}</td></tr>)}</tbody>
              </table></div>
            ) : <EmptyState title="No campaigns yet" body="Create one to get tracked links and see which leads it brings in." action={<Link className="rounded-full bg-primary px-5 py-2.5 font-semibold text-on-primary" href="/marketing/campaigns">Go to campaigns</Link>} />}
          </>
        )}
      </DataState>
    </>
  );
}

type Insight = { id: string; name: string; connected: boolean; figures: Record<string, number> | null; error: string | null };
function PlatformFigures({ period }: { period: { from: string; to: string } }) {
  const { api } = useSession();
  const state = useApi(() => api.request<Insight[]>('GET', '/api/v1/marketing/insights', undefined, { ...period }), [api, period.from, period.to]);
  return (
    <section className="mt-8"><h2 className="mb-3 text-xl font-bold">From connected platforms</h2>
      <DataState state={state}>{(rows) => (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">{rows.map((r) => (
          <li key={r.id} className="card p-4"><h3 className="font-semibold">{r.name}</h3>
            {r.figures ? <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">{Object.entries(r.figures).map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="text-lg font-bold">{v.toLocaleString('en-KE')}</dd></div>)}</dl>
              : r.connected ? <p className="mt-1 text-sm text-danger">Could not read figures: {r.error}</p>
                : <p className="mt-1 text-sm text-muted">Not connected, so there are no figures to show. <Link className="underline" href="/marketing/connections">Set it up</Link></p>}
          </li>
        ))}</ul>
      )}</DataState>
    </section>
  );
}

function Breakdown({ title, rows, label }: { title: string; rows: Row[]; label: (k: string) => string }) {
  return (
    <section className="card p-5"><h2 className="text-lg font-bold">{title}</h2>
      {rows.length ? <table className="mt-3 w-full text-left text-sm"><thead className="text-muted"><tr><th className="py-2">Source</th><th className="py-2 pl-3 text-right">Leads</th><th className="py-2 pl-3 text-right">Qualified</th><th className="py-2 pl-3 text-right">Customers</th></tr></thead><tbody>{rows.map((r) => <tr key={r.key} className="border-t border-line"><td className="py-2">{label(r.key)}</td><td className="py-2 pl-3 text-right">{r.leads}</td><td className="py-2 pl-3 text-right">{r.qualified}</td><td className="py-2 pl-3 text-right">{r.converted}</td></tr>)}</tbody></table> : <p className="mt-3 text-sm text-muted">No leads in this period.</p>}
    </section>
  );
}
