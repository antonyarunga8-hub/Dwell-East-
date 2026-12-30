'use client';

import { useState, type FormEvent } from 'react';
import { approvalDue, CONTENT_FORMATS, contentBlockers, PLATFORM_TEXT_LIMITS, postPath, postState, SOCIAL_PLATFORMS, STARTING_TIMES, TIMES_BASIS, type Campaign, type ContentBrief, type ContentFormat, type MarketingPost, type PostRevision, type PublishAttempt, type SocialPlatform } from '@dwell-east/domain';
import { AssetPicker } from '@/components/marketing/asset-picker';
import { channelLabel } from '@/components/marketing/campaign-form';
import { BriefView, Comments, nicheName, NicheSelect } from '@/components/marketing/pieces';
import { ReviewActions, type Send } from '@/components/marketing/review-actions';
import { Badge, Button, Field, Input, Modal, Select, Textarea, useToast } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDate, fmtDateTime, humanise, POST_STATE_TONE, postStateLabel, siteUrl } from '@/lib/site';
import { useRun } from '@/lib/use-run';

export const time = (iso: string) => new Intl.DateTimeFormat('en-KE', { timeStyle: 'short', timeZone: 'Africa/Nairobi' }).format(new Date(iso));
/** Nairobi wall-clock value for a datetime-local input. */
const local = (iso: string) => new Date(new Date(iso).getTime() + 3 * 3600_000).toISOString().slice(0, 16);

export function PostRow({ p, campaign, assignee, clashes = [], after, onEdit, onVariant, reload }: { p: MarketingPost; campaign?: Campaign; assignee?: string; /** Posts on the same platform within the hour. */ clashes?: MarketingPost[]; /** The post this one waits for. */ after?: MarketingPost; onEdit: () => void; onVariant: () => void; reload: () => Promise<void> }) {
  const { api, can } = useSession();
  const toast = useToast();
  const { run, busy } = useRun();
  const [finish, setFinish] = useState<'MARK_PUBLISHED' | 'MARK_FAILED' | 'RESCHEDULE' | null>(null);
  const [log, setLog] = useState<PublishAttempt[] | null>(null);
  const [text, setText] = useState('');
  const [older, setOlder] = useState<PostRevision[] | null>(null);
  const [repeat, setRepeat] = useState<{ every: string; times: string } | null>(null);
  const state = postState(p);
  const waiting = p.status === 'DRAFT' || p.status === 'IN_REVIEW';
  const problems = waiting ? contentBlockers([p.title, p.text, ...(p.brief?.script ?? [])].join('\n')) : [];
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
        <div><p className="font-semibold">{p.title}</p><p className="text-sm text-muted">{time(p.scheduledFor)} · {channelLabel(p.platform)}{campaign ? ` · ${campaign.name}` : ''}{assignee ? ` · ${assignee}` : ''}{automatic ? ' · publishes by itself' : ''}{p.variantOf ? ' · platform version' : ''}</p>{(p.niche || p.format) && <p className="text-sm text-muted">{[p.format && humanise(p.format), p.niche && nicheName(p.niche)].filter(Boolean).join(' · ')}</p>}</div>
        <Badge tone={POST_STATE_TONE[state]}>{postStateLabel(state)}</Badge>
      </div>
      {waiting && <p className="mt-2 text-sm text-muted">Approve by {fmtDateTime(approvalDue(p.scheduledFor))}{approvalDue(p.scheduledFor) < new Date().toISOString() && <span className="font-semibold text-danger"> · late</span>}</p>}
      {p.dependsOnId && <p className="mt-1 text-sm text-muted">Goes out after {after ? `“${after.title}”` : 'another post'}.</p>}
      {clashes.length > 0 && <p className="mt-1 text-sm text-accent-ink">Within an hour of {clashes.map((c) => `“${c.title}” (${time(c.scheduledFor)})`).join(', ')} on the same platform.</p>}
      {problems.map((x) => <p key={x} className="mt-1 text-sm text-danger">{x}.</p>)}
      <p className="mt-3 whitespace-pre-wrap text-sm">{p.text}</p>
      {!!p.assets?.length && <ul className="mt-3 flex gap-2 overflow-x-auto">{p.assets.map((a) => <li key={a.id} className="shrink-0">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={a.url} alt={a.alt} className="size-24 rounded-xl object-cover" /></li>)}</ul>}
      {link && <p className="mt-2 break-all text-xs text-muted">{link}</p>}
      {p.brief && <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold text-secondary">Brief</summary><div className="mt-3"><BriefView b={p.brief} /></div></details>}
      <details className="mt-2"><summary className="cursor-pointer text-sm font-semibold text-secondary">Comments</summary><div className="mt-3"><Discussion id={p.id} /></div></details>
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
        <Button size="sm" variant="ghost" onClick={() => setRepeat({ every: 'WEEK', times: '4' })}>Repeat</Button>
        {(p.version ?? 1) > 1 && <Button size="sm" variant="ghost" onClick={async () => { await run(async () => setOlder(await api.request<PostRevision[]>('GET', `/api/v1/marketing/posts/${p.id}/revisions`)), 'Earlier versions loaded'); }}>Earlier versions</Button>}
        {['PUBLISHED', 'CANCELLED'].includes(p.status) && !p.archivedAt && <Button size="sm" variant="ghost" disabled={busy} onClick={() => send({ action: 'ARCHIVE' }, 'Post archived')}>Archive</Button>}
        <Button size="sm" variant="ghost" onClick={async () => { await run(async () => setLog(await api.request<PublishAttempt[]>('GET', `/api/v1/marketing/posts/${p.id}/attempts`)), 'Publishing history loaded'); }}>History</Button>
        {!['PUBLISHING', 'PUBLISHED', 'CANCELLED'].includes(p.status) && <Button size="sm" variant="ghost" disabled={busy} onClick={() => send({ action: 'CANCEL' }, 'Post cancelled')}>Cancel post</Button>}
        {p.status === 'CANCELLED' && can('marketing:approve') && <Button size="sm" variant="ghost" disabled={busy} onClick={() => send({ action: 'RETURN', note: 'Restored after cancelling' }, 'Back in draft')}>Restore</Button>}
      </div>
      <Modal open={!!finish} onClose={() => setFinish(null)} title={finish === 'RESCHEDULE' ? 'Move this post' : finish === 'MARK_PUBLISHED' ? 'Record the live post' : 'What went wrong?'}>
        {finish === 'RESCHEDULE' ? <Field label="New date and time (Nairobi time)">{(x) => <Input {...x} type="datetime-local" value={text} onChange={(e) => setText(e.target.value)} />}</Field> : finish === 'MARK_PUBLISHED' ? <Field label="Link to the live post" hint={`It must be a link on ${channelLabel(p.platform)}`}>{(x) => <Input {...x} type="url" value={text} onChange={(e) => setText(e.target.value)} />}</Field> : <Field label="Reason">{(x) => <Textarea {...x} value={text} onChange={(e) => setText(e.target.value)} />}</Field>}
        <div className="mt-5 text-right"><Button loading={busy} disabled={text.trim().length < 3} onClick={async () => { if (await send(finish === 'RESCHEDULE' ? { action: finish, scheduledFor: `${text}:00+03:00` } : finish === 'MARK_PUBLISHED' ? { action: finish, url: text } : { action: finish, note: text }, 'Post updated')) setFinish(null); }}>Save</Button></div>
      </Modal>
      <Modal open={!!repeat} onClose={() => setRepeat(null)} title="Repeat this post">{repeat && <><p className="mb-4 text-sm">This makes copies as drafts. Each one needs its own review, so change the words where you can.</p><div className="grid gap-4 sm:grid-cols-2"><Field label="How often">{(x) => <Select {...x} value={repeat.every} onChange={(e) => setRepeat({ ...repeat, every: e.target.value })}><option value="WEEK">Every week</option><option value="TWO_WEEKS">Every two weeks</option><option value="FOUR_WEEKS">Every four weeks</option></Select>}</Field><Field label="Copies" hint="1 to 12">{(x) => <Input {...x} type="number" min={1} max={12} value={repeat.times} onChange={(e) => setRepeat({ ...repeat, times: e.target.value })} />}</Field></div><div className="mt-5 text-right"><Button loading={busy} onClick={async () => { if (await run(() => api.request('POST', `/api/v1/marketing/posts/${p.id}/repeat`, { every: repeat.every, times: Number(repeat.times) }), 'Copies added as drafts')) { setRepeat(null); await reload(); } }}>Add copies</Button></div></>}</Modal>
      <Modal open={!!older} onClose={() => setOlder(null)} title="Earlier versions" wide>{older && <ul className="divide-y divide-line text-sm">{older.map((v) => <li key={v.id} className="py-3"><p className="font-semibold">Version {v.version}, replaced {fmtDate(v.at)}: {v.title}</p><p className="mt-1 whitespace-pre-wrap">{v.text}</p></li>)}</ul>}</Modal>
      <Modal open={!!log} onClose={() => setLog(null)} title="Publishing history">{log && (log.length ? <ul className="divide-y divide-line text-sm">{log.map((a) => <li key={a.id} className="py-2"><p className="font-semibold">{{ PUBLISHED: 'Published', REJECTED: 'Not published', UNKNOWN: 'Result unclear' }[a.outcome]} {a.mode === 'AUTOMATIC' ? 'automatically' : 'by hand'}</p><p className="text-muted">{fmtDateTime(a.at)}{a.outcome !== 'PUBLISHED' && a.detail ? `: ${a.detail}` : ''}</p>{a.url && <a className="break-all text-secondary underline" href={a.url} target="_blank" rel="noopener noreferrer">{a.url}</a>}</li>)}</ul> : <p className="text-sm">Nobody has tried to publish this post yet.</p>)}</Modal>
    </li>
  );
}

/** Loads only once someone opens it. */
function Discussion({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return open ? <Comments kind="marketing_post" id={id} /> : <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Show comments</Button>;
}

const hasBrief = (b: ContentBrief) => Object.values(b).some((v) => v.length > 0);
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const NO_BRIEF: ContentBrief = { objective: '', audience: '', cta: '', hashtags: [], visual: '', script: [], assetsNeeded: [], altText: '', sources: [], measurement: '' };
export function PostForm({ others = [], post, from, defaultDate, publishable, campaigns, people, onDone }: { /** Posts this one could wait for. */ others?: MarketingPost[]; post?: MarketingPost; from?: MarketingPost; defaultDate?: string; publishable: SocialPlatform[]; campaigns: Campaign[]; people: { uid: string; name: string }[]; onDone: (p: MarketingPost) => void }) {
  const { api, me } = useSession();
  const { run, busy, errors } = useRun();
  const [f, setF] = useState(() => {
    const base = post ?? from;
    const platform: SocialPlatform = post?.platform ?? (from ? SOCIAL_PLATFORMS.find((s) => s !== from.platform)! : 'FACEBOOK');
    return { campaignId: base?.campaignId ?? '', platform, title: base?.title ?? '', text: base?.text ?? '', linkPath: base?.linkPath ?? '', when: base ? local(base.scheduledFor) : defaultDate ? `${defaultDate}T09:00` : '', assigneeUid: base?.assigneeUid ?? me?.profile.uid ?? '', automatic: post?.publishMode === 'AUTOMATIC', niche: base?.niche ?? '', format: base?.format ?? 'SINGLE_IMAGE', dependsOnId: post?.dependsOnId ?? '' };
  });
  const [assetIds, setAssetIds] = useState((post ?? from)?.assets?.map((a) => a.id) ?? []);
  const [b, setB] = useState(() => { const x = (post ?? from)?.brief ?? NO_BRIEF; return { ...x, hashtags: x.hashtags.join(' '), script: x.script.join('\n'), assetsNeeded: x.assetsNeeded.join('\n') }; });
  const brief = (k: 'objective' | 'audience' | 'cta' | 'hashtags' | 'visual' | 'script' | 'assetsNeeded' | 'altText' | 'measurement', name: string, hint?: string, rows?: number) => <Field label={name} hint={hint} error={Object.entries(errors).find(([x]) => x.startsWith(`brief.${k}`))?.[1]}>{(p) => rows ? <Textarea {...p} rows={rows} value={b[k]} onChange={(e) => setB({ ...b, [k]: e.target.value })} /> : <Input {...p} value={b[k]} onChange={(e) => setB({ ...b, [k]: e.target.value })} />}</Field>;
  const canPublish = publishable.includes(f.platform);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const limit = PLATFORM_TEXT_LIMITS[f.platform];
  async function save(e: FormEvent) {
    e.preventDefault();
    let saved: MarketingPost | null = null;
    const body: Record<string, unknown> & { brief: ContentBrief | null } = { campaignId: f.campaignId || null, platform: f.platform, title: f.title, text: f.text, linkPath: f.linkPath || null, scheduledFor: f.when ? `${f.when}:00+03:00` : '', assigneeUid: f.assigneeUid || undefined, assetIds, variantOf: post?.variantOf ?? from?.variantOf ?? from?.id ?? null, publishMode: f.automatic && canPublish ? 'AUTOMATIC' : 'MANUAL', niche: f.niche || null, format: f.format, dependsOnId: f.dependsOnId || null, propertyId: (post ?? from)?.propertyId ?? null,
      brief: { ...b, hashtags: b.hashtags.split(/[\s,]+/).map((x) => x.replace(/^#/, '')).filter(Boolean), script: lines(b.script), assetsNeeded: lines(b.assetsNeeded) } };
    if (body.brief && !hasBrief(body.brief)) body.brief = null;
    if (await run(async () => { saved = await api.request<MarketingPost>(post ? 'PUT' : 'POST', `/api/v1/marketing/posts${post ? `/${post.id}` : ''}`, body); }, 'Post saved')) onDone(saved!);
  }
  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Title (internal)" error={errors.title}>{(p) => <Input {...p} value={f.title} onChange={set('title')} />}</Field>
      <Field label="Platform">{(p) => <Select {...p} value={f.platform} onChange={set('platform')}>{SOCIAL_PLATFORMS.map((s) => <option key={s} value={s}>{channelLabel(s)}</option>)}</Select>}</Field>
      <div className="sm:col-span-2"><Field label="Post text" hint={`${f.text.length} of ${limit} characters`} error={errors.text ?? (f.text.length > limit ? `Too long for ${channelLabel(f.platform)}: ${f.text.length} of ${limit}` : undefined)}>{(p) => <Textarea {...p} rows={5} value={f.text} onChange={set('text')} />}</Field></div>
      <Field label="Post on (Nairobi time)" hint={`To try first on ${channelLabel(f.platform)}: ${STARTING_TIMES[f.platform]}. ${TIMES_BASIS}`} error={errors.scheduledFor && 'Choose a date and time'}>{(p) => <Input {...p} type="datetime-local" value={f.when} onChange={set('when')} />}</Field>
      <Field label="Responsible" error={errors.assigneeUid}>{(p) => <Select {...p} value={f.assigneeUid} onChange={set('assigneeUid')}>{!people.some((x) => x.uid === f.assigneeUid) && <option value={f.assigneeUid}>Me</option>}{people.map((x) => <option key={x.uid} value={x.uid}>{x.name}</option>)}</Select>}</Field>
      <Field label="Campaign (optional)">{(p) => <Select {...p} value={f.campaignId} onChange={set('campaignId')}><option value="">None</option>{campaigns.filter((c) => !['ARCHIVED', 'COMPLETED'].includes(c.status) || c.id === f.campaignId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
      <Field label="Link to a page on this site (optional)" hint="e.g. /properties/for-rent" error={errors.linkPath}>{(p) => <Input {...p} value={f.linkPath} onChange={set('linkPath')} />}</Field>
      <Field label="Niche (optional)">{(p) => <NicheSelect {...p} value={f.niche} onChange={(niche) => setF((x) => ({ ...x, niche }))} />}</Field>
      <Field label="Format">{(p) => <Select {...p} value={f.format} onChange={(e) => setF((x) => ({ ...x, format: e.target.value as ContentFormat }))}>{CONTENT_FORMATS.map((x) => <option key={x} value={x}>{humanise(x)}</option>)}</Select>}</Field>
      {others.length > 0 && <div className="sm:col-span-2"><Field label="Goes out after (optional)" hint="It waits until that post is published" error={errors.dependsOnId}>{(p) => <Select {...p} value={f.dependsOnId} onChange={set('dependsOnId')}><option value="">No other post</option>{others.map((x) => <option key={x.id} value={x.id}>{fmtDate(x.scheduledFor)}, {channelLabel(x.platform)}: {x.title}</option>)}</Select>}</Field></div>}
      <details className="sm:col-span-2"><summary className="cursor-pointer text-sm font-semibold text-secondary">Creative brief</summary><div className="mt-3 grid gap-4 sm:grid-cols-2">{brief('objective', 'Objective')}{brief('audience', 'Audience')}{brief('cta', 'Call to action')}{brief('hashtags', 'Hashtags')}<div className="sm:col-span-2">{brief('visual', 'What it should look like', undefined, 2)}</div><div className="sm:col-span-2">{brief('script', 'Slides or script', 'One slide or scene per line', 4)}</div>{brief('assetsNeeded', 'Still to make', 'One per line', 2)}{brief('altText', 'Image description')}{brief('measurement', 'How we measure it')}</div></details>
      <div className="min-w-0 sm:col-span-2"><AssetPicker max={10} value={assetIds} onChange={setAssetIds} error={errors.assetIds} /></div>
      {canPublish ? <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" className="mt-1" checked={f.automatic} onChange={(e) => setF((x) => ({ ...x, automatic: e.target.checked }))} /> Publish by itself at this time, once approved</label> : <p className="text-sm text-muted sm:col-span-2">{channelLabel(f.platform)} is not connected, so someone posts this by hand. We remind the person responsible when it is due.</p>}
      <div className="text-right sm:col-span-2"><Button type="submit" loading={busy}>Save draft</Button></div>
    </form>
  );
}
