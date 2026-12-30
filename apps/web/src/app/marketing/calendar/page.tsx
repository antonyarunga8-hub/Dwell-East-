'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { findClashes, POST_STATES, postState, SOCIAL_PLATFORMS, type Campaign, type MarketingPost, type PostState, type SocialPlatform } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { channelLabel } from '@/components/marketing/campaign-form';
import { NicheSelect } from '@/components/marketing/pieces';
import { PostForm, PostRow, time } from '@/components/marketing/post';
import { Badge, Button, cx, EmptyState, Field, Input, Modal, Select, Tabs } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDate, humanise, MARKETING_TONE, postStateLabel } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { lastDays, useRun } from '@/lib/use-run';

type View = 'month' | 'week' | 'day' | 'list';
const nairobiDay = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date(iso));
// Plain calendar dates (yyyy-mm-dd), moved in UTC so no time zone can shift them.
const at = (d: string) => new Date(`${d}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: string, n: number) => iso(new Date(at(d).getTime() + n * 86400_000));
const monday = (d: string) => addDays(d, -((at(d).getUTCDay() + 6) % 7));
const addMonths = (d: string, n: number) => iso(new Date(Date.UTC(at(d).getUTCFullYear(), at(d).getUTCMonth() + n, 1)));
const label = (d: string, o: Intl.DateTimeFormatOptions) => at(d).toLocaleDateString('en-KE', { ...o, timeZone: 'UTC' });

function range(view: View, date: string) {
  if (view === 'day') return { from: date, days: 1 };
  if (view === 'week') return { from: monday(date), days: 7 };
  if (view === 'list') { const first = addMonths(date, 0); return { from: first, days: (at(addMonths(date, 1)).getTime() - at(first).getTime()) / 86400_000 }; }
  const from = monday(addMonths(date, 0));
  const end = addMonths(date, 1);
  return { from, days: Math.ceil((at(end).getTime() - at(from).getTime()) / (7 * 86400_000)) * 7 };
}

export default function CalendarPage() { return <Suspense><Calendar /></Suspense>; }

function Calendar() {
  const { api } = useSession();
  const params = useSearchParams();
  const asked = params.get('date');
  const today = lastDays(1).to;
  const linked = asked && !Number.isNaN(Date.parse(asked)) ? nairobiDay(asked) : null;
  const [view, setView] = useState<View>(linked ? 'day' : 'month');
  const [date, setDate] = useState(linked ?? today);
  const [filter, setFilter] = useState({ platform: '', status: '', campaignId: '', assigneeUid: '', niche: '' });
  const [promoting, setPromoting] = useState<{ taskId: string | null; date: string } | null>(asked && linked && params.get('promote') ? { taskId: params.get('task'), date: linked } : null);
  const { run } = useRun();
  const { from, days } = range(view, date);
  const to = addDays(from, days);
  const posts = useApi(() => api.request<MarketingPost[]>('GET', '/api/v1/marketing/posts', undefined, { from: `${from}T00:00:00+03:00`, to: `${to}T00:00:00+03:00` }), [api, from, to]);
  const campaigns = useApi(() => api.request<Campaign[]>('GET', '/api/v1/marketing/campaigns'), [api]);
  const team = useApi(() => api.request<{ people: { uid: string; name: string }[]; publishable: SocialPlatform[] }>('GET', '/api/v1/marketing/team'), [api]);
  const [editing, setEditing] = useState<{ post?: MarketingPost; from?: MarketingPost } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const move = (n: number) => setDate(view === 'month' || view === 'list' ? addMonths(date, n) : addDays(date, n * (view === 'week' ? 7 : 1)));
  const title = view === 'month' || view === 'list' ? label(date, { month: 'long', year: 'numeric' }) : view === 'week' ? `${label(from, { day: 'numeric', month: 'short' })} to ${label(addDays(from, 6), { day: 'numeric', month: 'short', year: 'numeric' })}` : label(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const names = Object.fromEntries((team.data?.people ?? []).map((p) => [p.uid, p.name]));
  const connected = team.data?.publishable ?? [];
  const month = date.slice(0, 7);
  const last = view === 'month' ? addDays(addMonths(date, 1), -1) : addDays(to, -1);
  const running = (campaigns.data ?? []).filter((c) => !['ARCHIVED'].includes(c.status) && c.startsOn <= last && c.endsOn >= (view === 'month' ? `${month}-01` : from));
  const filtered = Object.values(filter).some(Boolean);
  const clashes = findClashes(posts.data ?? []);
  /** Same time of day, new date. */
  const drop = async (id: string, day: string) => { const p = posts.data?.find((x) => x.id === id); if (!p || nairobiDay(p.scheduledFor) === day) return; const clock = new Date(Date.parse(p.scheduledFor) + 3 * 3600_000).toISOString().slice(11, 19); if (await run(() => api.request('POST', `/api/v1/marketing/posts/${id}/actions`, { action: 'RESCHEDULE', scheduledFor: `${day}T${clock}+03:00` }), `Moved to ${label(day, { day: 'numeric', month: 'long' })}`)) await posts.reload(); };
  const row = (p: MarketingPost) => <PostRow key={p.id} p={p} clashes={clashes.get(p.id)} after={posts.data?.find((x) => x.id === p.dependsOnId)} campaign={campaigns.data?.find((c) => c.id === p.campaignId)} assignee={names[p.assigneeUid]} onEdit={() => { setOpen(null); setEditing({ post: p }); }} onVariant={() => { setOpen(null); setEditing({ from: p }); }} reload={posts.reload} />;
  const select = (k: keyof typeof filter, name: string, options: [string, string][]) => <Select aria-label={name} className="w-full sm:w-auto" value={filter[k]} onChange={(e) => setFilter({ ...filter, [k]: e.target.value })}><option value="">{name}: all</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>;
  return (
    <>
      <PageHeader title="Calendar" subtitle="Campaigns and social posts, from draft to published." actions={<><Button variant="secondary" onClick={() => setPromoting({ taskId: null, date: view === 'day' ? date : today })}>Promote a listing</Button><Button onClick={() => setEditing({})}>Plan a post</Button></>} />
      {team.data && <p className="mb-5 rounded-2xl bg-mint/40 px-4 py-3 text-sm">{connected.length ? `Approved posts can publish by themselves on ${connected.map(channelLabel).join(', ')}. Other platforms are posted by hand.` : 'No social account is connected. Someone posts each item on the platform, then pastes the live link here as proof.'} <Link className="underline" href="/marketing/connections">Connections</Link></p>}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={view} onChange={setView} items={[{ value: 'month', label: 'Month' }, { value: 'week', label: 'Week' }, { value: 'day', label: 'Day' }, { value: 'list', label: 'List' }]} />
        <Button size="sm" variant="secondary" aria-label={`Previous ${view === 'list' ? 'month' : view}`} onClick={() => move(-1)}>←</Button>
        <h2 className="text-lg font-bold" aria-live="polite">{title}</h2>
        <Button size="sm" variant="secondary" aria-label={`Next ${view === 'list' ? 'month' : view}`} onClick={() => move(1)}>→</Button>
        <Button size="sm" variant="ghost" onClick={() => setDate(today)}>Today</Button>
      </div>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {select('platform', 'Platform', SOCIAL_PLATFORMS.map((s) => [s, channelLabel(s)]))}
        {select('status', 'Status', POST_STATES.map((s) => [s, postStateLabel(s)]))}
        {select('campaignId', 'Campaign', (campaigns.data ?? []).map((c) => [c.id, c.name]))}
        {select('assigneeUid', 'Person', (team.data?.people ?? []).map((p) => [p.uid, p.name]))}
        <NicheSelect aria-label="Niche" className="w-full sm:w-auto" none="Niche: all" value={filter.niche} onChange={(niche) => setFilter({ ...filter, niche })} />
      </div>
      {running.length > 0 && <section className="mb-5" aria-label="Campaigns in this period"><h3 className="mb-2 text-sm font-semibold text-muted">Campaigns in this period</h3><ul className="flex flex-wrap gap-2">{running.map((c) => <li key={c.id}><Link href={`/marketing/campaigns/${c.id}`} className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-sm hover:border-secondary">{c.name} <span className="text-muted">{label(c.startsOn, { day: 'numeric', month: 'short' })} to {label(c.endsOn, { day: 'numeric', month: 'short' })}</span> <Badge tone={MARKETING_TONE[c.status]}>{humanise(c.status)}</Badge></Link></li>)}</ul></section>}
      <DataState state={posts}>
        {(all) => {
          const d = all.filter((p) => (!filter.platform || p.platform === filter.platform) && (filter.status ? postState(p) === (filter.status as PostState) : !p.archivedAt) && (!filter.niche || p.niche === filter.niche) && (!filter.campaignId || p.campaignId === filter.campaignId) && (!filter.assigneeUid || p.assigneeUid === filter.assigneeUid));
          const byDay = (k: string) => d.filter((p) => nairobiDay(p.scheduledFor) === k);
          const current = open ? all.find((p) => p.id === open) : undefined;
          const list = (
            <div className="space-y-7">{[...new Set(d.map((p) => nairobiDay(p.scheduledFor)))].map((k) => <section key={k}><h3 className="mb-2 text-sm font-semibold text-muted">{fmtDate(`${k}T12:00:00+03:00`)}</h3><ul className="space-y-2">{byDay(k).map(row)}</ul></section>)}</div>
          );
          const empty = <EmptyState title={filtered && all.length ? 'No posts match these filters' : `Nothing planned for ${title}`} body={filtered && all.length ? 'Change or clear a filter to see more.' : 'Plan a post to get it reviewed and scheduled.'} />;
          if (view !== 'month') return d.length ? list : empty;
          return (
            <>
              <div className="hidden md:block">
                <table className="w-full table-fixed border-separate border-spacing-0 overflow-hidden rounded-2xl border border-line bg-surface text-left text-sm">
                  <caption className="sr-only">Posts in {title}</caption>
                  <thead><tr>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => <th key={x} scope="col" className="border-b border-line p-2 font-semibold text-muted">{x}</th>)}</tr></thead>
                  <tbody>{Array.from({ length: days / 7 }, (_, w) => <tr key={w}>{Array.from({ length: 7 }, (_, i) => { const k = addDays(from, w * 7 + i); const items = byDay(k); return (
                    <td key={k} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void drop(e.dataTransfer.getData('text/plain'), k); }} className={cx('h-28 border-b border-r border-line/60 p-1.5 align-top last:border-r-0', !k.startsWith(month) && 'bg-line/25')}>
                      <button className={cx('mb-1 rounded-full px-2 py-0.5 text-xs font-semibold', k === today ? 'bg-primary text-on-primary' : 'hover:bg-mint/60')} aria-label={`Open ${label(k, { day: 'numeric', month: 'long' })}`} onClick={() => { setDate(k); setView('day'); }}>{Number(k.slice(8))}</button>
                      <ul className="space-y-1">{items.slice(0, 3).map((p) => <li key={p.id} draggable={['DRAFT', 'IN_REVIEW', 'APPROVED'].includes(p.status)} onDragStart={(e) => e.dataTransfer.setData('text/plain', p.id)}><button onClick={() => setOpen(p.id)} className="block w-full rounded-lg bg-mint/50 px-1.5 py-1 text-left text-xs hover:bg-mint"><span className="block truncate font-semibold">{p.title}</span><span className="block truncate">{time(p.scheduledFor)} {channelLabel(p.platform)}, {postStateLabel(postState(p)).toLowerCase()}{clashes.has(p.id) ? ', clash' : ''}</span></button></li>)}</ul>
                      {items.length > 3 && <button className="mt-1 text-xs font-semibold text-secondary" onClick={() => { setDate(k); setView('day'); }}>{items.length - 3} more</button>}
                    </td>); })}</tr>)}</tbody>
                </table>
                {!d.length && <p className="mt-3 text-sm text-muted">{filtered && all.length ? 'No posts match these filters.' : 'Nothing is planned yet. Plan a post to get it reviewed and scheduled.'}</p>}
              </div>
              <div className="md:hidden">{d.length ? list : empty}</div>
              <Modal open={!!current} onClose={() => setOpen(null)} title={current ? fmtDate(current.scheduledFor) : 'Post'} wide>{current && <ul>{row(current)}</ul>}</Modal>
            </>
          );
        }}
      </DataState>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.post ? 'Edit post' : editing?.from ? 'Version for another platform' : 'Plan a post'} wide>
        {editing && <PostForm {...editing} others={(posts.data ?? []).filter((x) => x.id !== editing.post?.id && !['CANCELLED', 'PUBLISHED'].includes(x.status))} defaultDate={view === 'day' ? date : undefined} publishable={connected} campaigns={campaigns.data ?? []} people={team.data?.people ?? []} onDone={(p) => { setEditing(null); const d = nairobiDay(p.scheduledFor); if (d >= from && d < to) void posts.reload(); else setDate(d); }} />}
      </Modal>
      <Modal open={!!promoting} onClose={() => setPromoting(null)} title="Promote a listing">{promoting && <Promote {...promoting} campaigns={campaigns.data ?? []} onDone={(d) => { setPromoting(null); setDate(d); setView('day'); void posts.reload(); }} />}</Modal>
    </>
  );
}

type Home = { id: string; slug: string; title: string; locationLabel: string; price: string };
/** The words come from the live listing, so nothing here lets anyone type a price or a feature. */
function Promote({ taskId, date, campaigns, onDone }: { taskId: string | null; date: string; campaigns: Campaign[]; onDone: (date: string) => void }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const homes = useApi(() => api.request<Home[]>('GET', '/api/v1/marketing/listings'), [api]);
  const [f, setF] = useState({ propertyId: '', campaignId: '', when: `${date}T10:00` });
  const [platforms, setPlatforms] = useState<SocialPlatform[]>(['FACEBOOK', 'INSTAGRAM']);
  async function save(e: FormEvent) { e.preventDefault(); if (await run(() => api.request('POST', '/api/v1/marketing/listings', { propertyId: f.propertyId, campaignId: f.campaignId || null, platforms, scheduledFor: f.when ? `${f.when}:00+03:00` : '', taskId }), 'Draft posts added')) onDone(f.when.slice(0, 10)); }
  return (
    <DataState state={homes} empty={(d) => (d.length ? null : <EmptyState title="No homes are live yet" body="A post can only promote a listing that has been approved and is on the market. Add and approve a real listing first." />)}>{(d) => (
      <form onSubmit={save} className="space-y-4" noValidate>
        <p className="text-sm">The caption is written from the listing’s own details and photos. Ask the agent to confirm them first.</p>
        <Field label="Listing" error={errors.propertyId}>{(p) => <Select {...p} value={f.propertyId} onChange={(e) => setF({ ...f, propertyId: e.target.value })}><option value="">Choose a listing</option>{d.map((h) => <option key={h.id} value={h.id}>{h.title}, {h.locationLabel}, {h.price}</option>)}</Select>}</Field>
        <Field label="Campaign (optional)">{(p) => <Select {...p} value={f.campaignId} onChange={(e) => setF({ ...f, campaignId: e.target.value })}><option value="">None</option>{campaigns.filter((c) => !['ARCHIVED', 'COMPLETED'].includes(c.status)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
        <Field label="Post on (Nairobi time)" error={errors.scheduledFor && 'Choose a date and time'}>{(p) => <Input {...p} type="datetime-local" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} />}</Field>
        <fieldset><legend className="field-label">Platforms</legend><div className="flex flex-wrap gap-3">{SOCIAL_PLATFORMS.map((s) => <label key={s} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={platforms.includes(s)} onChange={(e) => setPlatforms(e.target.checked ? [...platforms, s] : platforms.filter((x) => x !== s))} />{channelLabel(s)}</label>)}</div>{errors.platforms && <p className="text-sm text-danger">{errors.platforms}</p>}</fieldset>
        <div className="text-right"><Button type="submit" loading={busy} disabled={!f.propertyId}>Add draft posts</Button></div>
      </form>
    )}</DataState>
  );
}
