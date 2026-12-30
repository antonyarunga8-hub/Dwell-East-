'use client';

import Link from 'next/link';
import { useState } from 'react';
import { MARKETING_RESPONSIBILITIES, PLAN_BUDGET_SPLIT, PLAN_ITEMS, PLAN_MONTHS, PLAN_WEEKS, planDate, planMonthOf, type MarketingPlan, type PlanItem, type PlanMonth } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { channelLabel } from '@/components/marketing/campaign-form';
import { BriefView, nicheName } from '@/components/marketing/pieces';
import { Badge, Button, Field, Input, Modal, Tabs } from '@/components/ui';
import { useSession } from '@/lib/session';
import { humanise, MARKETING_TONE, TASK_TONE } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { lastDays, useRun } from '@/lib/use-run';

type Step = { kind: 'post' | 'task' | 'email'; id: string; status: string; label: string };
type Plan = { plan: MarketingPlan | null; progress: Record<string, Step[]> };
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const KIND: Record<PlanItem['kind'], string> = { POSTS: 'Posts', LISTING: 'Listing needed', ARTICLE: 'Article brief', EMAIL: 'Email' };
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const nextMonday = () => { const d = new Date(`${lastDays(1).to}T00:00:00Z`); return new Date(d.getTime() + (((8 - d.getUTCDay()) % 7) || 7) * 86400_000).toISOString().slice(0, 10); };

export default function PlanPage() {
  const { api } = useSession();
  const state = useApi(() => api.request<Plan>('GET', '/api/v1/marketing/plan'), [api]);
  const [month, setMonth] = useState<PlanMonth['key']>('m1');
  const [loading, setLoading] = useState(false);
  const m = PLAN_MONTHS.find((x) => x.key === month)!;
  return (
    <>
      <PageHeader title="90-day plan" subtitle="Thirteen weeks of written posts, scripts, emails and article briefs. Loading a month adds drafts. Nothing goes out until a person approves it." />
      <DataState state={state}>{(d) => {
        const loaded = !!d.plan?.loadedMonths.includes(month);
        const items = PLAN_ITEMS.filter((i) => planMonthOf(i.week).key === month);
        const weeks = [...new Set(items.map((i) => i.week))];
        return (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <Tabs value={month} onChange={setMonth} items={PLAN_MONTHS.map((x, i) => ({ value: x.key, label: `Month ${i + 1}` }))} />
              {loaded ? <Badge tone="green">Loaded into the calendar</Badge> : <Button onClick={() => setLoading(true)}>Load this month</Button>}
            </div>
            <Month m={m} campaignId={d.plan?.campaignIds[month]} />
            <div className="mt-6 space-y-3">{weeks.map((w) => { const own = items.filter((i) => i.week === w); return (
              <details key={w} className="card p-5" open={w === weeks[0]}>
                <summary className="cursor-pointer"><h3 className="inline text-lg font-bold">Week {w}: {PLAN_WEEKS[w - 1]!.theme}</h3>{d.plan && <span className="ml-2 text-sm text-muted">from {day(planDate(d.plan.startsOn, (w - 1) * 7))}</span>}</summary>
                <p className="mt-2 text-sm text-muted">{PLAN_WEEKS[w - 1]!.objective}</p>
                <ul className="mt-3 divide-y divide-line">{own.map((i) => <Item key={i.key} i={i} date={d.plan ? planDate(d.plan.startsOn, i.day) : null} steps={d.progress[i.key] ?? []} />)}</ul>
              </details>); })}</div>
            <Modal open={loading} onClose={() => setLoading(false)} title={`Load “${m.name}”`}>{loading && <Load m={m} plan={d.plan} onDone={(p) => { state.setData(p); setLoading(false); }} />}</Modal>
          </>
        );
      }}</DataState>
    </>
  );
}

function Load({ m, plan, onDone }: { m: PlanMonth; plan: MarketingPlan | null; onDone: (p: Plan) => void }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const [startsOn, setStartsOn] = useState(nextMonday);
  const items = PLAN_ITEMS.filter((i) => planMonthOf(i.week).key === m.key);
  return (
    <>
      <p className="text-sm">This adds a draft campaign, {items.reduce((n, i) => n + i.posts.length, 0)} draft posts, {items.filter((i) => i.kind === 'EMAIL').length} draft emails and the tasks that go with them. Tasks go only to people who already hold that responsibility.</p>
      {plan ? <p className="mt-3 text-sm text-muted">The plan started on {day(plan.startsOn)}, so these weeks follow on from it.</p> : <div className="mt-4"><Field label="Week 1 starts on" hint="A Monday" error={errors.startsOn}>{(p) => <Input {...p} type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />}</Field></div>}
      <div className="mt-5 text-right"><Button loading={busy} onClick={async () => { let r: Plan | null = null; if (await run(async () => { r = await api.request<Plan>('POST', '/api/v1/marketing/plan', { month: m.key, ...(plan ? {} : { startsOn }) }, undefined, 60_000); }, 'Month loaded as drafts')) onDone(r!); }}>Add the drafts</Button></div>
    </>
  );
}

const List = ({ name, items }: { name: string; items: readonly string[] }) => <div><dt className="font-semibold">{name}</dt><dd><ul className="text-muted">{items.map((x) => <li key={x}>{x}</li>)}</ul></dd></div>;
function Month({ m, campaignId }: { m: PlanMonth; campaignId?: string }) {
  return (
    <section className="card p-5">
      <h2 className="text-xl font-bold">{m.name}</h2>
      <p className="mt-1">{m.goal}</p>
      {campaignId && <Link className="mt-1 inline-block text-sm font-semibold text-secondary underline" href={`/marketing/campaigns/${campaignId}`}>Open the campaign</Link>}
      <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 xl:grid-cols-3">
        <List name="Main niches" items={m.primary.map(nicheName)} /><List name="Other niches" items={m.secondary.map(nicheName)} /><List name="Content pillars" items={m.pillars} />
        <List name="Search goal" items={[m.seoGoal]} /><List name="Lead goal" items={[m.leadGoal]} /><List name="What we measure" items={m.measures} />
        <List name="Needed first" items={m.needs} /><List name="Reviews" items={m.reviews} /><List name="Budget split to discuss" items={[...PLAN_BUDGET_SPLIT.map((b) => `${b.share}% ${b.line}`), 'No amount is set. The marketing director decides it, and a manager approves the campaign.']} />
      </dl>
    </section>
  );
}

function Item({ i, date, steps }: { i: PlanItem; date: string | null; steps: Step[] }) {
  return (
    <li className="py-3">
      <details>
        <summary className="cursor-pointer text-sm"><span className="font-semibold">{i.title}</span> <span className="text-muted">{DAYS[i.day % 7]}{date ? ` ${day(date)}` : ''} · {KIND[i.kind]} · {MARKETING_RESPONSIBILITIES[i.role].title}</span>{steps.map((s) => <Badge key={s.id} className="ml-1.5" tone={(s.kind === 'task' ? TASK_TONE : MARKETING_TONE)[s.status] ?? 'neutral'}>{s.kind === 'post' ? channelLabel(s.label as 'FACEBOOK') : s.kind === 'email' ? 'Email' : 'Task'}: {humanise(s.status).toLowerCase()}</Badge>)}</summary>
        <div className="mt-3 space-y-4 pl-4">
          {i.detail && <p className="whitespace-pre-wrap text-sm">{i.detail}</p>}
          {i.posts.map((p) => <article key={p.platform} className="rounded-2xl border border-line p-4"><h4 className="font-semibold">{channelLabel(p.platform)}: {humanise(p.format).toLowerCase()}, {p.time}</h4><p className="mb-3 mt-2 whitespace-pre-wrap text-sm">{p.text}</p><BriefView b={p.brief} /></article>)}
          {steps.some((s) => s.kind === 'post') && date && <Link className="text-sm font-semibold text-secondary underline" href={`/marketing/calendar?date=${date}T12:00:00%2B03:00`}>Open in the calendar</Link>}
        </div>
      </details>
    </li>
  );
}
