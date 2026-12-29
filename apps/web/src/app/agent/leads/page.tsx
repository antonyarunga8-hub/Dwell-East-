'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { LEAD_STAGES, type LeadStage } from '@dwell-east/domain';
import type { Lead } from '@dwell-east/domain';
import { NewLead } from '@/components/crm/new-lead';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, cx, EmptyState, Modal, Select, Tabs } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDate, humanise } from '@/lib/site';

type Scope = 'mine' | 'agency' | 'unassigned' | 'all';
const BAND_TONE = { HOT: 'red', WARM: 'orange', COLD: 'neutral' } as const;

function LeadRow({ l }: { l: Lead }) {
  return (
    <Link href={`/agent/leads/${l.id}`} className="card flex flex-wrap items-center justify-between gap-3 p-4 hover:border-secondary">
      <div className="min-w-0">
        <p className="font-semibold">{l.name}{l.escalated && <Badge tone="red" className="ml-2">Escalated</Badge>}</p>
        <p className="text-sm text-muted">{humanise(l.source)} · last activity {fmtDate(l.lastActivityAt)}</p>
      </div>
      <div className="flex items-center gap-2">
        <Badge tone={BAND_TONE[l.scoreBand]}>{l.scoreBand} · {l.score}</Badge>
        <Badge tone="mint">{humanise(l.stage)}</Badge>
      </div>
    </Link>
  );
}

function Leads() {
  const { api, can } = useSession();
  const params = useSearchParams();
  const router = useRouter();
  const stage = (params.get('stage') as LeadStage | null) ?? undefined;
  const [scope, setScope] = useState<Scope>(can('lead:read:agency') ? 'agency' : 'mine');
  const [view, setView] = useState<'list' | 'pipeline'>('list');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const state = useApi(() => api.crm.leads({ scope, stage, page, pageSize: view === 'pipeline' ? 100 : 25 }), [api, scope, stage, page, view]);
  const scopes: { value: Scope; label: string }[] = [
    { value: 'mine', label: 'My leads' },
    ...(can('lead:read:agency') ? [{ value: 'agency' as const, label: 'Agency' }, { value: 'unassigned' as const, label: 'Unassigned' }] : []),
    ...(can('lead:read:any') ? [{ value: 'all' as const, label: 'All' }] : []),
  ];
  return (
    <>
      <PageHeader title="Leads" subtitle="Every enquiry and viewing request, with its full history." actions={<><Tabs value={view} onChange={setView} items={[{ value: 'list', label: 'List' }, { value: 'pipeline', label: 'Pipeline' }]} /><Button onClick={() => setAdding(true)}>Add lead</Button></>} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs value={scope} onChange={(s) => { setScope(s); setPage(1); }} items={scopes} />
        <Select aria-label="Filter by stage" className="w-auto" value={stage ?? ''} onChange={(e) => router.replace(e.target.value ? `/agent/leads?stage=${e.target.value}` : '/agent/leads')}>
          <option value="">All stages</option>
          {LEAD_STAGES.map((s) => <option key={s} value={s}>{humanise(s)}</option>)}
        </Select>
      </div>
      <DataState state={state} empty={(d) => (d.items.length ? null : <EmptyState title="No leads here" body="New enquiries on your listings will appear here automatically." />)}>
        {(d) =>
          view === 'list' ? (
            <>
              <div className="space-y-2">{d.items.map((l) => <LeadRow key={l.id} l={l} />)}</div>
              {d.totalPages > 1 && (
                <div className="mt-6 flex items-center justify-center gap-3">
                  <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                  <span className="text-sm text-muted">Page {d.page} of {d.totalPages}</span>
                  <Button variant="secondary" size="sm" disabled={page >= d.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
                </div>
              )}
            </>
          ) : (
            <div className="flex gap-4 overflow-x-auto pb-4">
              {LEAD_STAGES.map((s) => {
                const col = d.items.filter((l) => l.stage === s);
                return (
                  <section key={s} className="w-64 shrink-0" aria-label={humanise(s)}>
                    <h2 className="mb-2 flex justify-between text-sm font-bold uppercase tracking-wide text-muted"><span>{humanise(s)}</span><span>{col.length}</span></h2>
                    <div className={cx('min-h-24 space-y-2 rounded-2xl bg-line/30 p-2')}>
                      {col.map((l) => (
                        <Link key={l.id} href={`/agent/leads/${l.id}`} className="block rounded-xl bg-surface p-3 text-sm shadow-sm hover:ring-2 hover:ring-secondary">
                          <p className="font-semibold">{l.name}</p>
                          <p className="text-xs text-muted">{l.scoreBand} · {fmtDate(l.lastActivityAt)}</p>
                        </Link>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )
        }
      </DataState>
      <Modal open={adding} onClose={() => setAdding(false)} title="Add a lead"><NewLead onDone={(l) => router.push(`/agent/leads/${l.id}`)} /></Modal>
    </>
  );
}
export default function Page() { return <Suspense><Leads /></Suspense>; }
