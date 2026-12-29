'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Commission } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, EmptyState, Field, Input, Modal, Textarea } from '@/components/ui';
import { PeriodPicker } from '@/components/ui/period';
import { useSession } from '@/lib/session';
import { fmtDate, fmtMoneyMinor, humanise } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { lastDays, useRun } from '@/lib/use-run';

type Row = { agentId: string; name: string; leads: number; contacted: number; medianFirstResponseMinutes: number | null; qualified: number; viewingsCompleted: number; noShows: number; converted: number; lost: number; conversionRate: number | null; commissionApprovedMinor: number; commissionPaidMinor: number };
type Report = { rows: Row[]; unassignedLeads: number; truncated: boolean };
const TONE = { PENDING: 'orange', APPROVED: 'mint', PAID: 'green', VOID: 'neutral' } as const;
const wait = (m: number | null) => (m == null ? '—' : m < 60 ? `${Math.round(m)} min` : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} days`);

export default function PerformancePage() {
  const { api, can } = useSession();
  const [period, setPeriod] = useState(() => lastDays(90));
  const report = useApi(() => api.request<Report>('GET', '/api/v1/crm/performance', undefined, { ...period }), [api, period.from, period.to]);
  const commissions = useApi(() => api.request<Commission[]>('GET', '/api/v1/crm/commissions'), [api]);
  const manager = can('commission:manage:agency') || can('commission:manage:any');
  return (
    <>
      <PageHeader title="Performance" subtitle="From leads and viewings in this period. A dash means there is nothing to measure yet." actions={<PeriodPicker value={period} onChange={setPeriod} />} />
      <DataState state={report} empty={(d) => (d.rows.length ? null : <EmptyState title="No activity in this period" body="Choose a longer period, or come back once leads and viewings are recorded." />)}>
        {(d) => (
          <>
            {d.truncated && <p role="alert" className="mb-4 text-sm text-danger">There is more data than this report can read. Choose a shorter period.</p>}
            {manager && d.unassignedLeads > 0 && <p className="mb-4 text-sm"><Link className="underline" href="/agent/leads">{d.unassignedLeads} {d.unassignedLeads === 1 ? 'lead has' : 'leads have'} no agent</Link>.</p>}
            <div role="region" aria-label="Performance by agent table" tabIndex={0} className="card overflow-x-auto"><table className="w-full text-left text-sm">
              <thead className="border-b border-line text-muted"><tr>{['Agent', 'Leads', 'First reply (median)', 'Qualified', 'Viewings done', 'No-shows', 'Won / lost', 'Win rate', 'Commission'].map((h, i) => <th key={h} className={`p-3 ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
              <tbody>{d.rows.map((r) => <tr key={r.agentId} className="border-b border-line/60 last:border-0"><td className="p-3 font-semibold">{r.name}</td><td className="p-3 text-right">{r.leads}</td><td className="p-3 text-right">{wait(r.medianFirstResponseMinutes)}</td><td className="p-3 text-right">{r.qualified}</td><td className="p-3 text-right">{r.viewingsCompleted}</td><td className="p-3 text-right">{r.noShows}</td><td className="p-3 text-right">{r.converted} / {r.lost}</td><td className="p-3 text-right">{r.conversionRate == null ? '—' : `${Math.round(r.conversionRate * 100)}%`}</td><td className="p-3 text-right">{fmtMoneyMinor(r.commissionApprovedMinor)}</td></tr>)}</tbody>
            </table></div>
          </>
        )}
      </DataState>
      <h2 className="mb-1 mt-10 text-2xl font-bold">Commission records</h2>
      <p className="mb-4 text-sm text-muted">A record of what is due. Marking one as paid does not move any money. {manager && 'Record commission from a converted lead.'}</p>
      <DataState state={commissions} empty={(d) => (d.length ? null : <EmptyState title="No commission recorded" body={manager ? 'Open a converted lead to record its commission.' : 'Your manager records commission when a lead is converted.'} />)}>
        {(d) => <ul className="space-y-2">{d.map((c) => <CommissionRow key={c.id} c={c} manager={manager} reload={commissions.reload} />)}</ul>}
      </DataState>
    </>
  );
}

function CommissionRow({ c, manager, reload }: { c: Commission; manager: boolean; reload: () => Promise<void> }) {
  const { api, me, can } = useSession();
  const { run, busy } = useRun();
  const [ask, setAsk] = useState<'MARK_PAID' | 'VOID' | null>(null);
  const [text, setText] = useState('');
  const act = async (body: Record<string, unknown>, ok: string) => { if (await run(() => api.request('POST', `/api/v1/crm/commissions/${c.id}/actions`, body), ok)) { setAsk(null); await reload(); } };
  const own = c.createdBy === me?.profile.uid && !can('settings:manage');
  return (
    <li className="card flex flex-wrap items-center justify-between gap-3 p-4">
      <div><p className="font-semibold">{fmtMoneyMinor(c.amountMinor)} <span className="font-normal text-muted">({c.rateBps / 100}% of {fmtMoneyMinor(c.dealValueMinor)})</span></p>
        <p className="text-sm text-muted">{fmtDate(c.createdAt)} · <Link className="underline" href={`/agent/leads/${c.leadId}`}>Open lead</Link>{c.referralFeeMinor ? ` · referral fee ${fmtMoneyMinor(c.referralFeeMinor)}` : ''}{c.paymentReference ? ` · paid, ref ${c.paymentReference}` : ''}</p>{c.note && <p className="text-sm">{c.note}</p>}</div>
      <div className="flex flex-wrap items-center gap-2"><Badge tone={TONE[c.status]}>{humanise(c.status)}</Badge>
        {manager && c.status === 'PENDING' && (own ? <span className="text-sm text-muted">Someone else must approve this</span> : <Button size="sm" loading={busy} onClick={() => act({ action: 'APPROVE' }, 'Commission approved')}>Approve</Button>)}
        {manager && c.status === 'APPROVED' && <Button size="sm" onClick={() => { setText(''); setAsk('MARK_PAID'); }}>Mark as paid</Button>}
        {manager && (c.status === 'PENDING' || c.status === 'APPROVED') && <Button size="sm" variant="ghost" onClick={() => { setText(''); setAsk('VOID'); }}>Void</Button>}
      </div>
      <Modal open={!!ask} onClose={() => setAsk(null)} title={ask === 'VOID' ? 'Void this record' : 'Mark as paid'}>
        {ask === 'VOID' ? <Field label="Why?">{(p) => <Textarea {...p} value={text} onChange={(e) => setText(e.target.value)} />}</Field> : <Field label="Payment reference" hint="From the bank or M-Pesa receipt. Pay the agent first; this only records it.">{(p) => <Input {...p} value={text} onChange={(e) => setText(e.target.value)} />}</Field>}
        <div className="mt-5 text-right"><Button loading={busy} disabled={text.trim().length < 4} onClick={() => act(ask === 'VOID' ? { action: ask, note: text } : { action: ask, paymentReference: text }, 'Commission updated')}>Save</Button></div>
      </Modal>
    </li>
  );
}
