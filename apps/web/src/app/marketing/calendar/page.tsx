'use client';

import { useState, type FormEvent } from 'react';
import { PLATFORM_TEXT_LIMITS, SOCIAL_PLATFORMS, trackedPath, type Campaign, type MarketingPost, type SocialPlatform } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { channelLabel } from '@/components/marketing/campaign-form';
import { ReviewActions, type Send } from '@/components/marketing/review-actions';
import { Badge, Button, EmptyState, Field, Input, Modal, Select, Textarea, useToast } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDate, humanise, MARKETING_TONE, siteUrl } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { lastDays, useRun } from '@/lib/use-run';

const day = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date(iso));
const time = (iso: string) => new Intl.DateTimeFormat('en-KE', { timeStyle: 'short', timeZone: 'Africa/Nairobi' }).format(new Date(iso));
const shift = (month: string, n: number) => { const [y, m] = month.split('-').map(Number) as [number, number]; return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
/** Nairobi wall-clock value for a datetime-local input. */
const local = (iso: string) => new Date(new Date(iso).getTime() + 3 * 3600_000).toISOString().slice(0, 16);

export default function CalendarPage() {
  const { api } = useSession();
  const [month, setMonth] = useState(() => lastDays(1).to.slice(0, 7));
  const posts = useApi(() => api.request<MarketingPost[]>('GET', '/api/v1/marketing/posts', undefined, { from: `${month}-01T00:00:00+03:00`, to: `${shift(month, 1)}-01T00:00:00+03:00` }), [api, month]);
  const campaigns = useApi(() => api.request<Campaign[]>('GET', '/api/v1/marketing/campaigns'), [api]);
  const team = useApi(() => api.request<{ people: { uid: string; name: string }[] }>('GET', '/api/v1/marketing/team'), [api]);
  const [editing, setEditing] = useState<MarketingPost | 'new' | null>(null);
  const title = new Date(`${month}-01T12:00:00Z`).toLocaleDateString('en-KE', { month: 'long', year: 'numeric' });
  const names = Object.fromEntries((team.data?.people ?? []).map((p) => [p.uid, p.name]));
  return (
    <>
      <PageHeader title="Content calendar" subtitle="Plan and approve social posts. We remind the person responsible when a post is due." actions={<Button onClick={() => setEditing('new')}>Plan a post</Button>} />
      <p className="mb-5 rounded-2xl bg-mint/40 px-4 py-3 text-sm">No social account is connected. Someone posts each item on the platform, then pastes the live link here as proof.</p>
      <div className="mb-5 flex items-center gap-3"><Button size="sm" variant="secondary" aria-label="Previous month" onClick={() => setMonth(shift(month, -1))}>←</Button><h2 className="min-w-40 text-center text-lg font-bold" aria-live="polite">{title}</h2><Button size="sm" variant="secondary" aria-label="Next month" onClick={() => setMonth(shift(month, 1))}>→</Button></div>
      <DataState state={posts} empty={(d) => (d.length ? null : <EmptyState title={`Nothing planned for ${title}`} body="Plan a post to get it reviewed and scheduled." />)}>
        {(d) => (
          <div className="space-y-7">{[...new Set(d.map((p) => day(p.scheduledFor)))].map((k) => (
            <section key={k}><h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">{fmtDate(`${k}T12:00:00+03:00`)}</h3>
              <ul className="space-y-2">{d.filter((p) => day(p.scheduledFor) === k).map((p) => <PostRow key={p.id} p={p} campaign={campaigns.data?.find((c) => c.id === p.campaignId)} assignee={names[p.assigneeUid]} onEdit={() => setEditing(p)} reload={posts.reload} />)}</ul>
            </section>
          ))}</div>
        )}
      </DataState>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Plan a post' : 'Edit post'} wide>
        {editing && <PostForm post={editing === 'new' ? undefined : editing} campaigns={campaigns.data ?? []} people={team.data?.people ?? []} onDone={(p) => { setEditing(null); if (day(p.scheduledFor).slice(0, 7) === month) void posts.reload(); else setMonth(day(p.scheduledFor).slice(0, 7)); }} />}
      </Modal>
    </>
  );
}

function PostRow({ p, campaign, assignee, onEdit, reload }: { p: MarketingPost; campaign?: Campaign; assignee?: string; onEdit: () => void; reload: () => Promise<void> }) {
  const { api, can } = useSession();
  const toast = useToast();
  const { run, busy } = useRun();
  const [finish, setFinish] = useState<'MARK_PUBLISHED' | 'MARK_FAILED' | null>(null);
  const [text, setText] = useState('');
  const send: Send = async (body, ok) => {
    const done = await run(() => api.request('POST', `/api/v1/marketing/posts/${p.id}/actions`, body), ok);
    if (done) await reload();
    return done;
  };
  const link = p.linkPath ? `${siteUrl()}${campaign ? trackedPath({ ...campaign, landingPath: p.linkPath }, p.platform, { content: p.id }) : p.linkPath}` : null;
  const copy = () => navigator.clipboard.writeText([p.text, link].filter(Boolean).join('\n\n')).then(() => toast('Post copied', 'success'), () => toast('Could not copy. Select the text instead.', 'error'));
  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="font-semibold">{p.title}</p><p className="text-sm text-muted">{time(p.scheduledFor)} · {channelLabel(p.platform)}{campaign ? ` · ${campaign.name}` : ''}{assignee ? ` · ${assignee}` : ''}</p></div>
        <Badge tone={MARKETING_TONE[p.status]}>{humanise(p.status)}</Badge>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm">{p.text}</p>
      {link && <p className="mt-2 break-all text-xs text-muted">{link}</p>}
      {p.reviewNote && <p className="mt-2 text-sm">Note: {p.reviewNote}</p>}
      {p.publishedUrl && <p className="mt-2 text-sm"><a className="text-secondary underline" href={p.publishedUrl} target="_blank" rel="noopener noreferrer">See the live post</a></p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {p.status === 'DRAFT' && <Button size="sm" variant="secondary" onClick={onEdit}>Edit</Button>}
        <ReviewActions status={p.status} authorUid={p.authorUid} send={send} busy={busy} />
        {p.status === 'APPROVED' && <><Button size="sm" variant="secondary" onClick={copy}>Copy post</Button><Button size="sm" onClick={() => { setText(''); setFinish('MARK_PUBLISHED'); }}>I’ve posted it</Button><Button size="sm" variant="ghost" onClick={() => { setText(''); setFinish('MARK_FAILED'); }}>Couldn’t post</Button></>}
        {p.status === 'FAILED' && <Button size="sm" loading={busy} onClick={() => send({ action: 'RETRY' }, 'Ready to post again')}>Try again</Button>}
        {!['PUBLISHED', 'CANCELLED'].includes(p.status) && <Button size="sm" variant="ghost" disabled={busy} onClick={() => send({ action: 'CANCEL' }, 'Post cancelled')}>Cancel post</Button>}
        {p.status === 'CANCELLED' && can('marketing:approve') && <Button size="sm" variant="ghost" disabled={busy} onClick={() => send({ action: 'RETURN', note: 'Restored after cancelling' }, 'Back in draft')}>Restore</Button>}
      </div>
      <Modal open={!!finish} onClose={() => setFinish(null)} title={finish === 'MARK_PUBLISHED' ? 'Record the live post' : 'What went wrong?'}>
        {finish === 'MARK_PUBLISHED' ? <Field label="Link to the live post" hint={`It must be a link on ${channelLabel(p.platform)}`}>{(x) => <Input {...x} type="url" value={text} onChange={(e) => setText(e.target.value)} />}</Field> : <Field label="Reason">{(x) => <Textarea {...x} value={text} onChange={(e) => setText(e.target.value)} />}</Field>}
        <div className="mt-5 text-right"><Button loading={busy} disabled={text.trim().length < 3} onClick={async () => { if (await send(finish === 'MARK_PUBLISHED' ? { action: finish, url: text } : { action: finish, note: text }, 'Post updated')) setFinish(null); }}>Save</Button></div>
      </Modal>
    </li>
  );
}

function PostForm({ post, campaigns, people, onDone }: { post?: MarketingPost; campaigns: Campaign[]; people: { uid: string; name: string }[]; onDone: (p: MarketingPost) => void }) {
  const { api, me } = useSession();
  const { run, busy, errors } = useRun();
  const [f, setF] = useState({ campaignId: post?.campaignId ?? '', platform: post?.platform ?? ('FACEBOOK' as SocialPlatform), title: post?.title ?? '', text: post?.text ?? '', linkPath: post?.linkPath ?? '', when: post ? local(post.scheduledFor) : '', assigneeUid: post?.assigneeUid ?? me?.profile.uid ?? '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const limit = PLATFORM_TEXT_LIMITS[f.platform];
  async function save(e: FormEvent) {
    e.preventDefault();
    let saved: MarketingPost | null = null;
    const body = { campaignId: f.campaignId || null, platform: f.platform, title: f.title, text: f.text, linkPath: f.linkPath || null, scheduledFor: f.when ? `${f.when}:00+03:00` : '', assigneeUid: f.assigneeUid || undefined };
    if (await run(async () => { saved = await api.request<MarketingPost>(post ? 'PUT' : 'POST', `/api/v1/marketing/posts${post ? `/${post.id}` : ''}`, body); }, 'Post saved')) onDone(saved!);
  }
  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Title (internal)" error={errors.title}>{(p) => <Input {...p} value={f.title} onChange={set('title')} />}</Field>
      <Field label="Platform">{(p) => <Select {...p} value={f.platform} onChange={set('platform')}>{SOCIAL_PLATFORMS.map((s) => <option key={s} value={s}>{channelLabel(s)}</option>)}</Select>}</Field>
      <div className="sm:col-span-2"><Field label="Post text" hint={`${f.text.length} of ${limit} characters`} error={errors.text ?? (f.text.length > limit ? `Too long for ${channelLabel(f.platform)}: ${f.text.length} of ${limit}` : undefined)}>{(p) => <Textarea {...p} rows={5} value={f.text} onChange={set('text')} />}</Field></div>
      <Field label="Post on (Nairobi time)" error={errors.scheduledFor && 'Choose a date and time'}>{(p) => <Input {...p} type="datetime-local" value={f.when} onChange={set('when')} />}</Field>
      <Field label="Responsible" error={errors.assigneeUid}>{(p) => <Select {...p} value={f.assigneeUid} onChange={set('assigneeUid')}>{!people.some((x) => x.uid === f.assigneeUid) && <option value={f.assigneeUid}>Me</option>}{people.map((x) => <option key={x.uid} value={x.uid}>{x.name}</option>)}</Select>}</Field>
      <Field label="Campaign (optional)">{(p) => <Select {...p} value={f.campaignId} onChange={set('campaignId')}><option value="">None</option>{campaigns.filter((c) => !['ARCHIVED', 'COMPLETED'].includes(c.status) || c.id === f.campaignId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
      <Field label="Link to a page on this site (optional)" hint="e.g. /properties/for-rent" error={errors.linkPath}>{(p) => <Input {...p} value={f.linkPath} onChange={set('linkPath')} />}</Field>
      <div className="text-right sm:col-span-2"><Button type="submit" loading={busy}>Save draft</Button></div>
    </form>
  );
}
