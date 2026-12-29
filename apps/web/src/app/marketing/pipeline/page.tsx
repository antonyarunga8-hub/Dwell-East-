'use client';

import Link from 'next/link';
import type { CampaignStatus, CampaignType, PipelineStage } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { typeLabel } from '@/components/marketing/campaign-form';
import { Badge, EmptyState } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDate, humanise, MARKETING_TONE } from '@/lib/site';
import { useApi } from '@/lib/use-api';

type Stage = { stage: PipelineStage; campaigns: { id: string; name: string; status: CampaignStatus; type: CampaignType | null; endsOn: string }[] };
export default function PipelinePage() {
  const { api } = useSession();
  const state = useApi(() => api.request<{ stages: Stage[] }>('GET', '/api/v1/marketing/overview'), [api]);
  return (
    <>
      <PageHeader title="Pipeline" subtitle="Each campaign moves from brief to optimization. Open one to finish its stage." />
      <DataState state={state} empty={(d) => (d.stages.some((s) => s.campaigns.length) ? null : <EmptyState title="No campaigns in the pipeline" body="A new campaign starts at the brief." action={<Link className="rounded-full bg-primary px-5 py-2.5 font-semibold text-on-primary" href="/marketing/campaigns">Go to campaigns</Link>} />)}>
        {(d) => <ol className="space-y-5">{d.stages.map((s, i) => <li key={s.stage}><h2 className="font-bold">{i + 1}. {humanise(s.stage)} <span className="font-normal text-muted">({s.campaigns.length})</span></h2>{s.campaigns.length > 0 && <ul className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">{s.campaigns.map((c) => <li key={c.id}><Link href={`/marketing/campaigns/${c.id}`} className="card flex flex-wrap items-center justify-between gap-2 p-4 hover:border-secondary"><span><span className="block font-semibold">{c.name}</span><span className="text-sm text-muted">{c.type ? `${typeLabel(c.type)} · ` : ''}ends {fmtDate(c.endsOn)}</span></span><Badge tone={MARKETING_TONE[c.status]}>{humanise(c.status)}</Badge></Link></li>)}</ul>}</li>)}</ol>}
      </DataState>
    </>
  );
}
