'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { AcquisitionType, CampaignStatus } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { channelLabel } from '@/components/marketing/campaign-form';
import { nicheName } from '@/components/marketing/pieces';
import { ResultCards, type Results } from '@/components/marketing/results';
import { Badge, Button, EmptyState } from '@/components/ui';
import { PeriodPicker } from '@/components/ui/period';
import { useSession } from '@/lib/session';
import { fmtMoneyMinor, humanise, MARKETING_TONE } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { lastDays } from '@/lib/use-run';

type Row = { key: string; leads: number; qualified: number; viewings: number; converted: number; hoursToContact: number | null };
type Count = { key: string; count: number };
type Report = { truncated: boolean; totals: Results; byAcquisition: Row[]; bySource: Row[]; byNiche: Row[]; lostReasons: Count[]; published: Count[]; response: { contacted: number; medianHours: number | null }; team: { name: string; postsPublished: number; tasksFinished: number; tasksOnTime: number }[]; campaigns: (Results & { id: string; name: string; status: CampaignStatus; budgetMinor: number })[] };
const ACQUISITION: Record<AcquisitionType, string> = { PAID: 'Paid ads', ORGANIC: 'Search engines', EMAIL: 'Email', REFERRAL: 'Other sites and links', UNKNOWN: 'Not known' };

export default function MarketingResultsPage() {
  const { api } = useSession();
  const [period, setPeriod] = useState(() => lastDays(30));
  const state = useApi(() => api.request<Report>('GET', '/api/v1/marketing/report', undefined, { ...period }), [api, period.from, period.to]);
  return (
    <>
      <PageHeader title="Results" subtitle="Leads created in this period and what became of them." actions={<><PeriodPicker value={period} onChange={setPeriod} />{state.data && <Button variant="secondary" onClick={() => download(state.data!, period)}>Download</Button>}</>} />
      <div className="mb-4 flex flex-wrap gap-2">{([[1, 'Today'], [7, '7 days'], [30, '30 days'], [90, '90 days']] as const).map(([n, name]) => <Button key={n} size="sm" variant="ghost" onClick={() => setPeriod(lastDays(n))}>{name}</Button>)}</div>
      <p className="mb-5 rounded-2xl bg-mint/40 px-4 py-3 text-sm">These figures come from Dwell East’s own leads, commission and the spend you record.</p>
      <DataState state={state}>
        {(d) => (
          <>
            {d.truncated && <p role="alert" className="mb-4 text-sm text-danger">There is more data than this report can read. Choose a shorter period.</p>}
            <ResultCards r={d.totals} />
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Breakdown title="How people found us" rows={d.byAcquisition} label={(k) => ACQUISITION[k as AcquisitionType]} />
              <Breakdown title="How they got in touch" rows={d.bySource} label={humanise} />
              <Breakdown title="Leads by niche" rows={d.byNiche} label={(k) => (k === 'UNCLASSIFIED' ? 'Not classified yet' : nicheName(k))} />
              <section className="card p-5"><h2 className="text-lg font-bold">Speed and losses</h2><p className="mt-3 text-sm">{d.response.contacted ? `Half of the ${d.response.contacted} contacted leads heard from us within ${d.response.medianHours} hours.` : 'No lead from this period has a recorded first contact.'}</p><Counts none="No leads from this period were lost." rows={d.lostReasons.map((x) => [humanise(x.key), x.count])} /></section>
              <section className="card p-5"><h2 className="text-lg font-bold">Published posts</h2><Counts none="No posts were recorded as published." rows={d.published.map((x) => [channelLabel(x.key), x.count])} /></section>
              <section className="card p-5"><h2 className="text-lg font-bold">Work finished</h2>{d.team.length ? <div role="region" aria-label="Work finished" tabIndex={0} className="overflow-x-auto"><table className="mt-3 w-full text-left text-sm"><thead className="text-muted"><tr><th className="py-2">Person</th><th className="py-2 pl-3 text-right">Posts</th><th className="py-2 pl-3 text-right">Tasks</th><th className="py-2 pl-3 text-right">On time</th></tr></thead><tbody>{d.team.map((t, i) => <tr key={i} className="border-t border-line"><td className="py-2">{t.name}</td><td className="py-2 pl-3 text-right">{t.postsPublished}</td><td className="py-2 pl-3 text-right">{t.tasksFinished}</td><td className="py-2 pl-3 text-right">{t.tasksOnTime}</td></tr>)}</tbody></table></div> : <p className="mt-3 text-sm text-muted">No posts or tasks were finished in this period.</p>}</section>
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
      {rows.length ? <div role="region" aria-label={title} tabIndex={0} className="overflow-x-auto"><table className="mt-3 w-full text-left text-xs sm:text-sm"><thead className="text-muted"><tr><th className="py-2">Source</th><th className="py-2 pl-1.5 text-right sm:pl-3">Leads</th><th className="py-2 pl-1.5 text-right sm:pl-3">Qualified</th><th className="py-2 pl-1.5 text-right sm:pl-3">Viewings</th><th className="py-2 pl-1.5 text-right sm:pl-3">Customers</th></tr></thead><tbody>{rows.map((r) => <tr key={r.key} className="border-t border-line"><td className="py-2">{label(r.key)}</td><td className="py-2 pl-1.5 text-right sm:pl-3">{r.leads}</td><td className="py-2 pl-1.5 text-right sm:pl-3">{r.qualified}</td><td className="py-2 pl-1.5 text-right sm:pl-3">{r.viewings}</td><td className="py-2 pl-1.5 text-right sm:pl-3">{r.converted}</td></tr>)}</tbody></table></div> : <p className="mt-3 text-sm text-muted">No leads in this period.</p>}
    </section>
  );
}

const Counts = ({ rows, none }: { rows: [string, number][]; none: string }) => (rows.length ? <ul className="mt-3 text-sm">{rows.map(([k, n]) => <li key={k} className="flex justify-between gap-3 border-t border-line py-2"><span>{k}</span><span>{n}</span></li>)}</ul> : <p className="mt-3 text-sm text-muted">{none}</p>);

/** A spreadsheet of the figures on this page. It holds totals only, no customer details. */
function download(d: Report, period: { from: string; to: string }) {
  // A leading =, +, - or @ would run as a formula in a spreadsheet.
  const cell = (v: string | number | null) => { const s = String(v ?? ''); return `"${(typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  const rows: (string | number | null)[][] = [
    ['Section', 'Name', 'Leads', 'Qualified', 'Viewings', 'Customers', 'Hours to first contact', 'Spend (KES)', 'Commission (KES)'],
    ['All', `${period.from} to ${period.to}`, d.totals.leads, d.totals.qualified, d.totals.viewings, d.totals.converted, d.response.medianHours, d.totals.spendMinor / 100, d.totals.revenueMinor / 100],
    ...([['How people found us', d.byAcquisition], ['How they got in touch', d.bySource], ['Niche', d.byNiche]] as const).flatMap(([name, list]) => list.map((r) => [name, humanise(r.key), r.leads, r.qualified, r.viewings, r.converted, r.hoursToContact, null, null])),
    ...d.campaigns.map((c) => ['Campaign', c.name, c.leads, c.qualified, c.viewings, c.converted, null, c.spendMinor / 100, c.revenueMinor / 100]),
  ];
  const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = `marketing-results-${period.from}-to-${period.to}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
