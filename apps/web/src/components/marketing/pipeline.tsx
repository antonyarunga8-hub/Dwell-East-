'use client';

import { useState } from 'react';
import { PIPELINE_STAGES, STAGE_PROMPTS, type Campaign, type CampaignReport, type CampaignStageEntry, type PipelineStage } from '@dwell-east/domain';
import { DataState } from '@/components/layout/portal';
import { Button, cx, Field, Modal, Select, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDateTime, fmtMoneyMinor, humanise } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

type Pipeline = { stage: PipelineStage; done: boolean; blocker: string | null; history: (CampaignStageEntry & { byName: string | null })[]; reports: CampaignReport[] };

/** Where a campaign is, what is needed to move on, and a permanent record of each finished stage. */
export function PipelinePanel({ campaign, onChange }: { campaign: Campaign; onChange: () => Promise<void> }) {
  const { api } = useSession();
  const path = `/api/v1/marketing/campaigns/${campaign.id}/pipeline`;
  const state = useApi(() => api.request<Pipeline>('GET', path), [api, path]);
  const { run, busy, errors } = useRun();
  const [record, setRecord] = useState('');
  const [back, setBack] = useState<{ to: PipelineStage; why: string } | null>(null);
  const act = async (body: object, ok: string) => { if (await run(() => api.request('POST', path, body), ok)) { setRecord(''); setBack(null); await onChange(); } };
  return (
    <section className="card p-5" aria-labelledby="pipeline-title">
      <h2 id="pipeline-title" className="text-lg font-bold">Pipeline</h2>
      <DataState state={state} skeleton={1}>{(d) => {
        const at = PIPELINE_STAGES.indexOf(d.stage);
        return (
          <>
            <ol className="mt-3 flex flex-wrap gap-1.5">{PIPELINE_STAGES.map((s, i) => { const done = d.done || i < at; const now = !d.done && i === at; return <li key={s} aria-current={now ? 'step' : undefined} className={cx('rounded-full px-3 py-1 text-xs font-semibold', done ? 'bg-mint text-ink' : now ? 'bg-primary text-on-primary' : 'border border-line text-muted')}>{done && <span aria-hidden>✓ </span>}{humanise(s)}{done && <span className="sr-only"> (done)</span>}</li>; })}</ol>
            {d.done ? <p className="mt-4 text-sm">Every stage is finished.</p> : campaign.status !== 'ARCHIVED' && (
              <form className="mt-5" onSubmit={(e) => { e.preventDefault(); void act({ action: 'FINISH', stage: d.stage, record }, `${humanise(d.stage)} finished`); }}>
                <Field label={`${humanise(d.stage)}: ${STAGE_PROMPTS[d.stage]}`} error={errors.record}>{(p) => <Textarea {...p} rows={3} value={record} onChange={(e) => setRecord(e.target.value)} />}</Field>
                {d.blocker && <p className="mt-2 text-sm font-semibold">Before you can finish this stage: {d.blocker.charAt(0).toLowerCase() + d.blocker.slice(1)}.</p>}
                <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" type="submit" loading={busy} disabled={!!d.blocker || record.trim().length < 10}>Finish {humanise(d.stage).toLowerCase()}</Button>{at > 0 && <Button size="sm" type="button" variant="ghost" onClick={() => setBack({ to: PIPELINE_STAGES[at - 1]!, why: '' })}>Send back</Button>}</div>
              </form>
            )}
            {d.reports.map((r) => <div key={r.id} className="mt-5 rounded-2xl bg-mint/40 p-4 text-sm"><h3 className="font-bold">Results when the campaign ended, {fmtDateTime(r.createdAt)}</h3><p className="mt-1">{r.figures.leads} leads, {r.figures.qualified} qualified, {r.figures.converted} customers. Spend {fmtMoneyMinor(r.figures.spendMinor ?? 0)}, commission {fmtMoneyMinor(r.figures.revenueMinor ?? 0)}. {r.postsPublished} posts published, {r.postsFailed} failed. {r.emailsSubmitted} emails handed to the provider.</p></div>)}
            {d.history.length > 0 && <details className="mt-5 text-sm"><summary className="cursor-pointer font-semibold">Stage history ({d.history.length})</summary><ul className="mt-2 divide-y divide-line">{d.history.map((h) => <li key={h.id} className="py-2"><p><span className="font-semibold">{humanise(h.stage)} {h.action === 'COMPLETED' ? 'finished' : `sent back to ${humanise(h.toStage ?? '').toLowerCase()}`}</span> <span className="text-muted">{fmtDateTime(h.at)}{h.byName ? ` by ${h.byName}` : ''}</span></p><p className="whitespace-pre-wrap">{h.record}</p></li>)}</ul></details>}
            <Modal open={!!back} onClose={() => setBack(null)} title="Send back to an earlier stage">{back && <div className="space-y-4">
              <Field label="Stage">{(p) => <Select {...p} value={back.to} onChange={(e) => setBack({ ...back, to: e.target.value as PipelineStage })}>{PIPELINE_STAGES.slice(0, at).map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</Select>}</Field>
              <Field label="What needs to change?">{(p) => <Textarea {...p} value={back.why} onChange={(e) => setBack({ ...back, why: e.target.value })} />}</Field>
              <div className="text-right"><Button loading={busy} disabled={back.why.trim().length < 5} onClick={() => act({ action: 'SEND_BACK', stage: d.stage, toStage: back.to, record: back.why }, 'Sent back')}>Send back</Button></div>
            </div>}</Modal>
          </>
        );
      }}</DataState>
    </section>
  );
}
