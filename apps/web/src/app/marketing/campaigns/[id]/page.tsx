'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { trackedPath, type Campaign, type CampaignSpend, type MarketingChannel, type MarketingEmail, type MarketingPost } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { CampaignForm, channelLabel, typeLabel } from '@/components/marketing/campaign-form';
import { EmailForm } from '@/components/marketing/email-form';
import { Comments } from '@/components/marketing/pieces';
import { PipelinePanel } from '@/components/marketing/pipeline';
import { ResultCards, type Results } from '@/components/marketing/results';
import { ReviewActions, type Send } from '@/components/marketing/review-actions';
import { Badge, Button, Field, Input, Modal, Select, useToast } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDate, fmtDateTime, fmtMoneyMinor, humanise, MARKETING_TONE, siteUrl } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { lastDays, useRun } from '@/lib/use-run';

type Detail = { campaign: Campaign; spend: CampaignSpend[]; posts: MarketingPost[]; emails: MarketingEmail[]; results: Results };

export default function CampaignPage() {
  const { id } = useParams<{ id: string }>();
  const { api, can } = useSession();
  const state = useApi(() => api.request<Detail>('GET', `/api/v1/marketing/campaigns/${id}`), [api, id]);
  const team = useApi(() => api.request<{ emailConfigured: boolean }>('GET', '/api/v1/marketing/team'), [api]);
  const { run, busy } = useRun();
  const [editing, setEditing] = useState(false);
  const [emailing, setEmailing] = useState<MarketingEmail | 'new' | null>(null);
  const [sending, setSending] = useState<MarketingEmail | null>(null);
  const post = (path: string): Send => async (body, ok) => {
    const done = await run(() => api.request('POST', `/api/v1/marketing/${path}/actions`, body), ok);
    if (done) await state.reload();
    return done;
  };
  return (
    <DataState state={state}>
      {({ campaign: c, spend, posts, emails, results }) => {
        const send = post(`campaigns/${c.id}`);
        const status = <Badge tone={MARKETING_TONE[c.status]}>{humanise(c.status)}</Badge>;
        return (
          <>
            <PageHeader title={c.name} subtitle={<><Link className="underline" href="/marketing/campaigns">All campaigns</Link> · {c.type ? typeLabel(c.type) : humanise(c.objective)} · {fmtDate(c.startsOn)} to {fmtDate(c.endsOn)}</>} actions={status} />
            {c.reviewNote && <p className="mb-4 rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent-ink">Returned: {c.reviewNote}</p>}
            <div className="mb-6 flex flex-wrap items-center gap-2">
              {c.status === 'DRAFT' && <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>Edit</Button>}
              <ReviewActions status={c.status} authorUid={c.ownerUid} send={send} busy={busy} />
              {(c.status === 'APPROVED' || c.status === 'PAUSED') && <Button size="sm" loading={busy} onClick={() => send({ action: 'ACTIVATE' }, 'Campaign is active')}>{c.status === 'PAUSED' ? 'Resume' : 'Activate'}</Button>}
              {c.status === 'ACTIVE' && <Button size="sm" variant="secondary" loading={busy} onClick={() => send({ action: 'PAUSE' }, 'Campaign paused')}>Pause</Button>}
              {(c.status === 'ACTIVE' || c.status === 'PAUSED') && <Button size="sm" variant="ghost" disabled={busy} onClick={() => send({ action: 'COMPLETE' }, 'Campaign completed')}>Complete</Button>}
              {['DRAFT', 'APPROVED', 'COMPLETED'].includes(c.status) && <Button size="sm" variant="ghost" disabled={busy} onClick={() => send({ action: 'ARCHIVE' }, 'Campaign archived')}>Archive</Button>}
            </div>
            {can('ai:use') && <p className="mb-5 text-sm"><Link className="font-semibold text-secondary underline" href={`/marketing/assistant?task=CAMPAIGN_BRIEF&campaign=${c.id}`}>Ask AI to help plan this campaign</Link></p>}
            {c.landingPageId && <p className="mb-5 text-sm">Landing page: <Link className="font-semibold text-secondary underline" href={`/admin/cms/${c.landingPageId}`}>edit and publish it</Link>. The campaign cannot start until it is live.</p>}
            <PipelinePanel key={c.updatedAt} campaign={c} onChange={state.reload} />
            <section className="card mt-6 p-5"><h2 className="mb-3 text-lg font-bold">Comments</h2><Comments kind="campaign" id={c.id} /></section>
            <h2 className="mb-3 mt-8 text-xl font-bold">Results so far</h2>
            <ResultCards r={results} />
            <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
              <Links c={c} />
              <Spend c={c} spend={spend} reload={state.reload} />
              <section className="card p-5">
                <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Emails</h2>{c.status !== 'ARCHIVED' && c.status !== 'COMPLETED' && <Button size="sm" variant="ghost" onClick={() => setEmailing('new')}>New email</Button>}</div>
                {team.data && !team.data.emailConfigured && <p className="mt-2 text-sm text-muted">No email provider is configured. You can write and approve emails, but nothing can be sent yet.</p>}
                <ul className="mt-3 divide-y divide-line">
                  {emails.map((e) => (
                    <li key={e.id} className="py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{e.subject}</p><Badge tone={MARKETING_TONE[e.status]}>{humanise(e.status)}</Badge></div>
                      <p className="text-sm text-muted">{e.segment.kind === 'ALL_OPTED_IN' ? 'Everyone who opted in' : `Opted-in people with a matching saved search${e.segment.locationSlug ? ` in ${e.segment.locationSlug}` : ''}`}{['SENDING', 'SENT'].includes(e.status) ? ` · ${e.submitted} handed to the provider, ${e.failed} failed, ${e.unsubscribed} unsubscribed` : ''}</p>
                      {e.reviewNote && <p className="text-sm">Returned: {e.reviewNote}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {['DRAFT', 'IN_REVIEW'].includes(e.status) && <Button size="sm" variant="secondary" onClick={() => setEmailing(e)}>{e.status === 'DRAFT' ? 'Edit' : 'Read'}</Button>}
                        <ReviewActions status={e.status} authorUid={e.authorUid} send={post(`emails/${e.id}`)} busy={busy} />
                        {e.status === 'APPROVED' && can('marketing:approve') && <Button size="sm" disabled={busy || c.status !== 'ACTIVE' || !team.data?.emailConfigured} onClick={() => setSending(e)}>Send</Button>}
                        {['DRAFT', 'APPROVED', 'SENDING'].includes(e.status) && <Button size="sm" variant="ghost" disabled={busy} onClick={() => post(`emails/${e.id}`)({ action: 'CANCEL' }, 'Email cancelled')}>{e.status === 'SENDING' ? 'Stop sending' : 'Cancel'}</Button>}
                      </div>
                    </li>
                  ))}
                </ul>
                {!emails.length && <p className="mt-3 text-sm text-muted">No emails in this campaign.</p>}
              </section>
              <section className="card p-5">
                <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Posts</h2><Link href="/marketing/calendar" className="text-sm font-semibold text-secondary">Open the calendar</Link></div>
                <ul className="mt-3 divide-y divide-line">{posts.map((p) => <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span><span className="block font-semibold">{p.title}</span><span className="text-muted">{channelLabel(p.platform)} · {fmtDateTime(p.scheduledFor)}</span></span><Badge tone={MARKETING_TONE[p.status]}>{humanise(p.status)}</Badge></li>)}</ul>
                {!posts.length && <p className="mt-3 text-sm text-muted">No posts planned for this campaign.</p>}
              </section>
            </div>
            <Modal open={editing} onClose={() => setEditing(false)} title="Edit campaign" wide><CampaignForm campaign={c} onDone={() => { setEditing(false); void state.reload(); }} /></Modal>
            <Modal open={!!emailing} onClose={() => setEmailing(null)} title={emailing === 'new' ? 'New email' : emailing?.status === 'IN_REVIEW' ? 'Email in review' : 'Edit email'} wide>{emailing && <EmailForm campaignId={c.id} email={emailing === 'new' ? undefined : emailing} onDone={() => { setEmailing(null); void state.reload(); }} />}</Modal>
            <Modal open={!!sending} onClose={() => setSending(null)} title="Send this email?">
              <p>“{sending?.subject}” goes to {sending?.segment.kind === 'ALL_OPTED_IN' ? 'everyone who opted in to marketing' : 'opted-in people with a matching saved search'}. Emails already sent cannot be taken back.</p>
              <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setSending(null)}>Not yet</Button><Button loading={busy} onClick={async () => { if (sending && await post(`emails/${sending.id}`)({ action: 'SEND' }, 'Sending has started')) setSending(null); }}>Send email</Button></div>
            </Modal>
          </>
        );
      }}
    </DataState>
  );
}

function Links({ c }: { c: Campaign }) {
  const toast = useToast();
  const [paid, setPaid] = useState(false);
  return (
    <section className="card p-5">
      <h2 className="text-lg font-bold">Tracked links</h2>
      <p className="mt-1 text-sm text-muted">Use these links so enquiries are credited to this campaign.</p>
      <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} /> These are for paid social ads</label>
      <ul className="mt-3 space-y-3">{c.channels.map((ch) => {
        const url = `${siteUrl()}${trackedPath(c, ch, { paid })}`;
        return <li key={ch}><p className="text-sm font-semibold">{channelLabel(ch)}</p><div className="flex items-center gap-2"><code className="min-w-0 flex-1 truncate rounded-lg bg-line/40 px-2 py-1.5 text-xs">{url}</code><Button size="sm" variant="ghost" aria-label={`Copy ${channelLabel(ch)} link`} onClick={() => navigator.clipboard.writeText(url).then(() => toast('Link copied', 'success'), () => toast('Could not copy. Select the link instead.', 'error'))}>Copy</Button></div></li>;
      })}</ul>
    </section>
  );
}

function Spend({ c, spend, reload }: { c: Campaign; spend: CampaignSpend[]; reload: () => Promise<void> }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const [f, setF] = useState({ channel: c.channels[0] as MarketingChannel, amount: '', spentOn: lastDays(1).to, reference: '' });
  const allowed = c.status !== 'DRAFT' && c.status !== 'IN_REVIEW';
  const total = spend.reduce((s, x) => s + x.amountMinor, 0);
  return (
    <section className="card p-5">
      <h2 className="text-lg font-bold">Spend</h2>
      <p className="mt-1 text-sm">{fmtMoneyMinor(total)} of {fmtMoneyMinor(c.budgetMinor)} budget{total > c.budgetMinor && <span className="font-semibold text-danger"> · over budget</span>}</p>
      {allowed ? (
        <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.request('POST', `/api/v1/marketing/campaigns/${c.id}/spend`, { ...f, amount: Number(f.amount) }), 'Spend recorded')) { setF({ ...f, amount: '', reference: '' }); await reload(); } }}>
          <Field label="Channel">{(p) => <Select {...p} value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value as MarketingChannel })}>{c.channels.map((ch) => <option key={ch} value={ch}>{channelLabel(ch)}</option>)}</Select>}</Field>
          <Field label="Amount (KES)" hint="Use a minus to correct a mistake" error={errors.amount}>{(p) => <Input {...p} type="number" step="any" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />}</Field>
          <Field label="Date" error={errors.spentOn}>{(p) => <Input {...p} type="date" value={f.spentOn} onChange={(e) => setF({ ...f, spentOn: e.target.value })} />}</Field>
          <Field label="Invoice or receipt" error={errors.reference}>{(p) => <Input {...p} value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />}</Field>
          <div className="text-right sm:col-span-2"><Button size="sm" type="submit" loading={busy} disabled={!Number(f.amount) || f.reference.trim().length < 3}>Record spend</Button></div>
        </form>
      ) : <p className="mt-3 text-sm text-muted">You can record spend once the campaign is approved.</p>}
      <ul className="mt-4 divide-y divide-line text-sm">{spend.map((s) => <li key={s.id} className="flex justify-between gap-3 py-2"><span>{channelLabel(s.channel)} · {fmtDate(s.spentOn)}<span className="block text-xs text-muted">{s.reference}</span></span><span className="font-semibold">{fmtMoneyMinor(s.amountMinor)}</span></li>)}</ul>
    </section>
  );
}
