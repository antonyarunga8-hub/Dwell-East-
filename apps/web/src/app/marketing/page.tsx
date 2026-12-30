'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import type { CampaignStatus, PipelineStage, SocialPlatform } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { ActivityList, type Activity } from '@/components/marketing/activity';
import { channelLabel } from '@/components/marketing/campaign-form';
import { Badge } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDateTime, fmtMoneyMinor, humanise, MARKETING_TONE } from '@/lib/site';
import { useApi } from '@/lib/use-api';

type Item = { id: string; title: string; platform: SocialPlatform; scheduledFor: string; reviewNote: string | null };
type Overview = {
  stages: { stage: PipelineStage; campaigns: unknown[] }[]; approvals: { kind: string; name: string; link: string }[]; upcoming: Item[]; overdue: Item[]; failed: Item[];
  tasks: { open: number; mine: number; overdue: number; unassigned: number }; budgets: { id: string; name: string; status: CampaignStatus; budgetMinor: number; spendMinor: number }[];
  unstaffed: number; responsibilities: number; activity: Activity[];
};

export default function MarketingOverviewPage() {
  const { api, can } = useSession();
  const state = useApi(() => api.request<Overview>('GET', '/api/v1/marketing/overview'), [api]);
  return (
    <>
      <PageHeader title="Marketing" subtitle="What needs doing today, and where every campaign is." />
      <DataState state={state}>{(d) => (
        <div className="space-y-6">
          {d.unstaffed > 0 && <p className="rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent-ink">Nobody holds {d.unstaffed} of the {d.responsibilities} marketing responsibilities. Their tasks go to a manager until <Link className="font-semibold underline" href="/marketing/team">someone is assigned</Link>.</p>}
          <nav aria-label="Plan and ideas" className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-secondary"><Link className="underline" href="/marketing/plan">See the 90-day plan</Link><Link className="underline" href="/marketing/niches">Research a niche</Link>{can('ai:use') && <Link className="underline" href="/marketing/assistant?task=NEXT_ACTIONS">Ask AI what to do next</Link>}</nav>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">{([['Waiting for approval', d.approvals.length], ['Posts overdue', d.overdue.length], ['My open tasks', d.tasks.mine], ['Tasks with no owner', d.tasks.unassigned]] as const).map(([k, v]) => <div key={k} className="card p-4"><dt className="text-sm text-muted">{k}</dt><dd className="mt-1 text-2xl font-extrabold">{v}</dd></div>)}</dl>
          <Card title="Pipeline" link={['/marketing/pipeline', 'See campaigns']}>
            <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">{d.stages.map((s) => <li key={s.stage} className="rounded-xl border border-line p-3"><span className="block text-xs text-muted">{humanise(s.stage)}</span><span className="text-lg font-bold">{s.campaigns.length}</span></li>)}</ol>
          </Card>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card title="Waiting for approval">{d.approvals.length ? <ul className="mt-2 divide-y divide-line text-sm">{d.approvals.map((a, i) => <li key={i} className="flex justify-between gap-3 py-2"><Link className="font-semibold hover:underline" href={a.link}>{a.name}</Link><span className="text-muted">{a.kind}</span></li>)}</ul> : <Nothing>Nothing is waiting.</Nothing>}</Card>
            <Card title="Posts that need attention">{d.failed.length + d.overdue.length ? <Posts rows={[...d.failed.map((p) => ({ ...p, why: p.reviewNote ?? 'Not published' })), ...d.overdue.map((p) => ({ ...p, why: 'Due and not published yet' }))]} /> : <Nothing>No failed or overdue posts.</Nothing>}</Card>
            <Card title="Next 7 days" link={['/marketing/calendar', 'Open calendar']}>{d.upcoming.length ? <Posts rows={d.upcoming} /> : <Nothing>No approved posts in the next 7 days.</Nothing>}</Card>
            <Card title="Budgets" link={['/marketing/results', 'See results']}>{d.budgets.length ? <ul className="mt-2 divide-y divide-line text-sm">{d.budgets.map((b) => <li key={b.id} className="py-2"><div className="flex flex-wrap justify-between gap-2"><span><Link className="font-semibold hover:underline" href={`/marketing/campaigns/${b.id}`}>{b.name}</Link> <Badge tone={MARKETING_TONE[b.status]}>{humanise(b.status)}</Badge></span><span>{fmtMoneyMinor(b.spendMinor)} of {fmtMoneyMinor(b.budgetMinor)}{b.spendMinor > b.budgetMinor && <span className="font-semibold text-danger"> over budget</span>}</span></div>{b.budgetMinor > 0 && <progress className="mt-1.5 h-1.5 w-full accent-[var(--color-primary)]" aria-label={`${b.name}: share of budget spent`} max={b.budgetMinor} value={Math.min(b.spendMinor, b.budgetMinor)} />}</li>)}</ul> : <Nothing>No approved campaigns. Spend appears here once you record it.</Nothing>}</Card>
          </div>
          <Card title="Recent activity" link={['/marketing/activity', 'See all']}><ActivityList rows={d.activity} /></Card>
        </div>
      )}</DataState>
    </>
  );
}
const Nothing = ({ children }: { children: ReactNode }) => <p className="mt-2 text-sm text-muted">{children}</p>;
const Card = ({ title, link, children }: { title: string; link?: [string, string]; children: ReactNode }) => <section className="card p-5"><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">{title}</h2>{link && <Link href={link[0]} className="text-sm font-semibold text-secondary">{link[1]}</Link>}</div>{children}</section>;
const Posts = ({ rows }: { rows: (Item & { why?: string })[] }) => <ul className="mt-2 divide-y divide-line text-sm">{rows.map((p) => <li key={p.id} className="py-2"><Link className="font-semibold hover:underline" href={`/marketing/calendar?date=${p.scheduledFor}`}>{p.title}</Link><span className="block text-muted">{channelLabel(p.platform)} · {fmtDateTime(p.scheduledFor)}{p.why ? ` · ${p.why}` : ''}</span></li>)}</ul>;
