'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CONFIDENCE_METHOD, NICHE_GROUPS, type Confidence, type NicheGroup, type NicheId, type NicheStatus } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, EmptyState, Tabs } from '@/components/ui';
import { useSession } from '@/lib/session';
import { humanise } from '@/lib/site';
import { useApi } from '@/lib/use-api';

type NicheRow = { id: NicheId; name: string; group: NicheGroup; audience: string; status: NicheStatus; priority: 'PRIMARY' | 'SECONDARY' | null; evidence: number; lastEvidenceAt: string | null; confidence: Confidence; gaps: number; figures: { leads: number; qualified: number; converted: number; listings: number; searches: number } };
const TONE = { UNRESEARCHED: 'neutral', EMERGING: 'orange', ACTIVE: 'green', PAUSED: 'neutral' } as const;
type Filter = 'all' | 'ACTIVE' | 'EMERGING' | 'UNRESEARCHED';

export default function NichesPage() {
  const { api } = useSession();
  const state = useApi(() => api.request<NicheRow[]>('GET', '/api/v1/marketing/niches'), [api]);
  const [f, setF] = useState<Filter>('all');
  return (
    <>
      <PageHeader title="Niches" subtitle="The audiences we could focus on, what we know about each, and what still needs evidence." />
      <p className="mb-5 rounded-2xl bg-mint/40 px-4 py-3 text-sm">Every niche starts as our own assumptions, not market research. Lead figures count only leads that staff have classified in the last 90 days.</p>
      <DataState state={state}>{(d) => {
        const n = (s: NicheStatus) => d.filter((x) => x.status === s).length;
        const rows = f === 'all' ? d : d.filter((x) => x.status === f);
        return (
          <>
            <div className="mb-5"><Tabs value={f} onChange={setF} items={[{ value: 'all', label: 'All', count: d.length }, { value: 'ACTIVE', label: 'Active', count: n('ACTIVE') }, { value: 'EMERGING', label: 'Emerging', count: n('EMERGING') }, { value: 'UNRESEARCHED', label: 'Not researched', count: n('UNRESEARCHED') }]} /></div>
            {!rows.length && <EmptyState title={`No ${f === 'ACTIVE' ? 'active' : f === 'EMERGING' ? 'emerging' : 'unresearched'} niches`} body={f === 'ACTIVE' ? 'A marketing manager makes a niche active once the evidence supports it.' : 'Adding evidence moves a niche from not researched to emerging.'} />}
            {(Object.keys(NICHE_GROUPS) as NicheGroup[]).map((g) => { const own = rows.filter((x) => x.group === g); return own.length > 0 && (
              <section key={g} className="mb-7"><h2 className="mb-3 text-xl font-bold">{NICHE_GROUPS[g]}</h2>
                <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{own.map((x) => (
                  <li key={x.id} className="card p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-bold"><Link className="hover:underline" href={`/marketing/niches/${x.id}`}>{x.name}</Link></h3><Badge tone={TONE[x.status]}>{x.status === 'UNRESEARCHED' ? 'Not researched' : humanise(x.status)}</Badge></div>
                    <p className="mt-1 text-sm text-muted">{x.audience}</p>
                    <p className="mt-2 text-sm">{x.figures.leads} leads, {x.figures.qualified} qualified, {x.figures.converted} customers</p>
                    <p className="text-sm text-muted">{x.evidence ? `${x.evidence} pieces of evidence, ${x.confidence.toLowerCase()} confidence` : 'No evidence yet'}. {x.gaps} of 11 topics unconfirmed.{x.priority ? ` ${humanise(x.priority)} focus.` : ''}</p>
                  </li>))}</ul>
              </section>); })}
            <p className="text-sm text-muted">How confidence is worked out. {CONFIDENCE_METHOD}</p>
          </>
        );
      }}</DataState>
    </>
  );
}
