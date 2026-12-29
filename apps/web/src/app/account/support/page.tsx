'use client';

import Link from 'next/link';
import type { SupportReply, SupportTicket } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Conversation } from '@/components/support/conversation';
import { Badge, EmptyState } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDate } from '@/lib/site';
import { useApi } from '@/lib/use-api';

type Ticket = Pick<SupportTicket, 'id' | 'subject' | 'message' | 'status' | 'createdAt'> & { replies: Pick<SupportReply, 'id' | 'from' | 'body' | 'at'>[] };
const LABEL = { OPEN: 'Received', IN_PROGRESS: 'Being handled', RESOLVED: 'Resolved', CLOSED: 'Closed' } as const;
const link = <Link href="/support" className="rounded-full bg-primary px-5 py-2.5 font-semibold text-on-primary">Ask for help</Link>;

export default function MySupportPage() {
  const { api } = useSession();
  const state = useApi(() => api.request<Ticket[]>('GET', '/api/v1/me/support'), [api]);
  return (
    <>
      <PageHeader title="Support" subtitle="Your requests and our replies." actions={link} />
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No requests" body="Requests you send while signed in appear here with our replies." />)}>
        {(d) => <ul className="space-y-4">{d.map((t) => <li key={t.id} className="card space-y-4 p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-bold">{t.subject}</h2><p className="text-sm text-muted">Sent {fmtDate(t.createdAt)}</p></div><Badge tone={t.status === 'RESOLVED' ? 'green' : t.status === 'CLOSED' ? 'neutral' : 'orange'}>{LABEL[t.status]}</Badge></div><p className="whitespace-pre-wrap text-sm">{t.message}</p><Conversation ticketId={t.id} replies={t.replies} closed={t.status === 'CLOSED'} onSent={state.reload} /></li>)}</ul>}
      </DataState>
    </>
  );
}
