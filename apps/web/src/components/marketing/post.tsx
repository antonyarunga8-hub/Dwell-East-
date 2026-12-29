'use client';

import { useState, type FormEvent } from 'react';
import { PLATFORM_TEXT_LIMITS, postPath, SOCIAL_PLATFORMS, type Campaign, type MarketingPost, type PublishAttempt, type SocialPlatform } from '@dwell-east/domain';
import { AssetPicker } from '@/components/marketing/asset-picker';
import { channelLabel } from '@/components/marketing/campaign-form';
import { ReviewActions, type Send } from '@/components/marketing/review-actions';
import { Badge, Button, Field, Input, Modal, Select, Textarea, useToast } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDateTime, humanise, MARKETING_TONE, siteUrl } from '@/lib/site';
import { useRun } from '@/lib/use-run';

export const time = (iso: string) => new Intl.DateTimeFormat('en-KE', { timeStyle: 'short', timeZone: 'Africa/Nairobi' }).format(new Date(iso));
/** Nairobi wall-clock value for a datetime-local input. */
const local = (iso: string) => new Date(new Date(iso).getTime() + 3 * 3600_000).toISOString().slice(0, 16);

export function PostRow({ p, campaign, assignee, onEdit, onVariant, reload }: { p: MarketingPost; campaign?: Campaign; assignee?: string; onEdit: () => void; onVariant: () => void; reload: () => Promise<void> }) {
  const { api, can } = useSession();
  const toast = useToast();
  const { run, busy } = useRun();
  const [finish, setFinish] = useState<'MARK_PUBLISHED' | 'MARK_FAILED' | 'RESCHEDULE' | null>(null);
  const [log, setLog] = useState<PublishAttempt[] | null>(null);
  const [text, setText] = useState('');
  const send: Send = async (body, ok) => {
    const done = await run(() => api.request('POST', `/api/v1/marketing/posts/${p.id}/actions`, body), ok);
    if (done) await reload();
    return done;
  };
  const path = postPath(p, campaign);
  const link = path && `${siteUrl()}${path}`;
  const automatic = p.publishMode === 'AUTOMATIC';
  const copy = () => navigator.clipboard.writeText([p.text, link].filter(Boolean).join('\n\n')).then(() => toast('Post copied', 'success'), () => toast('Could not copy. Select the text instead.', 'error'));
  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="font-semibold">{p.title}</p><p className="text-sm text-muted">{time(p.scheduledFor)} · {channelLabel(p.platform)}{campaign ? ` · ${campaign.name}` : ''}{assignee ? ` · ${assignee}` : ''}{automatic ? ' · publishes by itself' : ''}{p.variantOf ? ' · platform version' : ''}</p></div>
        <Badge tone={MARKETING_TONE[p.status]}>{humanise(p.status)}</Badge>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm">{p.text}</p>
      {!!p.assets?.length && <ul className="mt-3 flex gap-2 overflow-x-auto">{p.assets.map((a) => <li key={a.id} className="shrink-0">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={a.url} alt={a.alt} className="size-24 rounded-xl object-cover" /></li>)}</ul>}
      {link && <p className="mt-2 break-all text-xs text-muted">{link}</p>}
      {p.reviewNote && <p className="mt-2 text-sm">Note: {p.reviewNote}</p>}
      {p.publishedUrl && <p className="mt-2 text-sm"><a className="text-secondary underline" href={p.publishedUrl} target="_blank" rel="noopener noreferrer">See the live post</a></p>}
      {p.nextAttemptAt && p.status === 'APPROVED' && <p className="mt-2 text-sm">Trying again {fmtDateTime(p.nextAttemptAt)}.</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {p.status === 'DRAFT' && <Button size="sm" variant="secondary" onClick={onEdit}>Edit</Button>}
        <ReviewActions status={p.status} authorUid={p.authorUid} send={send} busy={busy} />
        {p.status === 'APPROVED' && <><Button size="sm" variant="secondary" onClick={copy}>Copy post</Button><Button size="sm" onClick={() => { setText(''); setFinish('MARK_PUBLISHED'); }}>I’ve posted it</Button><Button size="sm" variant="ghost" onClick={() => { setText(''); setFinish('MARK_FAILED'); }}>Couldn’t post</Button></>}
        {p.status === 'FAILED' && <Button size="sm" variant="secondary" onClick={() => { setText(''); setFinish('MARK_PUBLISHED'); }}>It did go out</Button>}
        {p.status === 'FAILED' && <Button size="sm" loading={busy} onClick={() => send({ action: 'RETRY' }, 'Ready to post again')}>Try again</Button>}
        {['DRAFT', 'IN_REVIEW', 'APPROVED'].includes(p.status) && <Button size="sm" variant="ghost" onClick={() => { setText(local(p.scheduledFor)); setFinish('RESCHEDULE'); }}>Move</Button>}
        <Button size="sm" variant="ghost" onClick={onVariant}>Version for another platform</Button>
        <Button size="sm" variant="ghost" onClick={async () => { await run(async () => setLog(await api.request<PublishAttempt[]>('GET', `/api/v1/marketing/posts/${p.id}/attempts`)), 'Publishing history loaded'); }}>History</Button>
        {!['PUBLISHING', 'PUBLISHED', 'CANCELLED'].includes(p.status) && <Button size="sm" variant="ghost" disabled={busy} onClick={() => send({ action: 'CANCEL' }, 'Post cancelled')}>Cancel post</Button>}
        {p.status === 'CANCELLED' && can('marketing:approve') && <Button size="sm" variant="ghost" disabled={busy} onClick={() => send({ action: 'RETURN', note: 'Restored after cancelling' }, 'Back in draft')}>Restore</Button>}
      </div>
      <Modal open={!!finish} onClose={() => setFinish(null)} title={finish === 'RESCHEDULE' ? 'Move this post' : finish === 'MARK_PUBLISHED' ? 'Record the live post' : 'What went wrong?'}>
        {finish === 'RESCHEDULE' ? <Field label="New date and time (Nairobi time)">{(x) => <Input {...x} type="datetime-local" value={text} onChange={(e) => setText(e.target.value)} />}</Field> : finish === 'MARK_PUBLISHED' ? <Field label="Link to the live post" hint={`It must be a link on ${channelLabel(p.platform)}`}>{(x) => <Input {...x} type="url" value={text} onChange={(e) => setText(e.target.value)} />}</Field> : <Field label="Reason">{(x) => <Textarea {...x} value={text} onChange={(e) => setText(e.target.value)} />}</Field>}
        <div className="mt-5 text-right"><Button loading={busy} disabled={text.trim().length < 3} onClick={async () => { if (await send(finish === 'RESCHEDULE' ? { action: finish, scheduledFor: `${text}:00+03:00` } : finish === 'MARK_PUBLISHED' ? { action: finish, url: text } : { action: finish, note: text }, 'Post updated')) setFinish(null); }}>Save</Button></div>
      </Modal>
      <Modal open={!!log} onClose={() => setLog(null)} title="Publishing history">{log && (log.length ? <ul className="divide-y divide-line text-sm">{log.map((a) => <li key={a.id} className="py-2"><p className="font-semibold">{{ PUBLISHED: 'Published', REJECTED: 'Not published', UNKNOWN: 'Result unclear' }[a.outcome]} {a.mode === 'AUTOMATIC' ? 'automatically' : 'by hand'}</p><p className="text-muted">{fmtDateTime(a.at)}{a.outcome !== 'PUBLISHED' && a.detail ? `: ${a.detail}` : ''}</p>{a.url && <a className="break-all text-secondary underline" href={a.url} target="_blank" rel="noopener noreferrer">{a.url}</a>}</li>)}</ul> : <p className="text-sm">Nobody has tried to publish this post yet.</p>)}</Modal>
    </li>
  );
}

export function PostForm({ post, from, defaultDate, publishable, campaigns, people, onDone }: { post?: MarketingPost; from?: MarketingPost; defaultDate?: string; publishable: SocialPlatform[]; campaigns: Campaign[]; people: { uid: string; name: string }[]; onDone: (p: MarketingPost) => void }) {
  const { api, me } = useSession();
  const { run, busy, errors } = useRun();
  const [f, setF] = useState(() => {
    const base = post ?? from;
    const platform: SocialPlatform = post?.platform ?? (from ? SOCIAL_PLATFORMS.find((s) => s !== from.platform)! : 'FACEBOOK');
    return { campaignId: base?.campaignId ?? '', platform, title: base?.title ?? '', text: base?.text ?? '', linkPath: base?.linkPath ?? '', when: base ? local(base.scheduledFor) : defaultDate ? `${defaultDate}T09:00` : '', assigneeUid: base?.assigneeUid ?? me?.profile.uid ?? '', automatic: post?.publishMode === 'AUTOMATIC' };
  });
  const [assetIds, setAssetIds] = useState((post ?? from)?.assets?.map((a) => a.id) ?? []);
  const canPublish = publishable.includes(f.platform);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const limit = PLATFORM_TEXT_LIMITS[f.platform];
  async function save(e: FormEvent) {
    e.preventDefault();
    let saved: MarketingPost | null = null;
    const body = { campaignId: f.campaignId || null, platform: f.platform, title: f.title, text: f.text, linkPath: f.linkPath || null, scheduledFor: f.when ? `${f.when}:00+03:00` : '', assigneeUid: f.assigneeUid || undefined, assetIds, variantOf: post?.variantOf ?? from?.variantOf ?? from?.id ?? null, publishMode: f.automatic && canPublish ? 'AUTOMATIC' : 'MANUAL' };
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
      <div className="min-w-0 sm:col-span-2"><AssetPicker value={assetIds} onChange={setAssetIds} error={errors.assetIds} /></div>
      {canPublish ? <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" className="mt-1" checked={f.automatic} onChange={(e) => setF((x) => ({ ...x, automatic: e.target.checked }))} /> Publish by itself at this time, once approved</label> : <p className="text-sm text-muted sm:col-span-2">{channelLabel(f.platform)} is not connected, so someone posts this by hand. We remind the person responsible when it is due.</p>}
      <div className="text-right sm:col-span-2"><Button type="submit" loading={busy}>Save draft</Button></div>
    </form>
  );
}
