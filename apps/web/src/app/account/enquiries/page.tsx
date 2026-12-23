'use client';

import Link from 'next/link';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, EmptyState } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { CUSTOMER_STAGE_LABEL, fmtDate } from '@/lib/site';

export default function EnquiriesPage() {
  const { api } = useSession();
  const state = useApi(() => api.me.enquiries(), [api]);
  return (
    <>
      <PageHeader title="Enquiries" subtitle="Every home you've asked about, and where it stands." />
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No enquiries yet" body="When you contact an agent about a home, the conversation appears here." />)}>
        {(d) => (
          <ul className="space-y-3">
            {d.map((e) => (
              <li key={e.id}>
                <Link href={`/account/enquiries/${e.id}`} className="card flex items-center justify-between gap-4 p-5 hover:border-secondary">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{e.property?.title ?? 'General enquiry'}</p>
                    <p className="text-sm text-muted">Sent {fmtDate(e.createdAt)} · last update {fmtDate(e.lastActivityAt)}</p>
                  </div>
                  <Badge tone={e.stage === 'LOST' ? 'neutral' : e.stage === 'CONVERTED' ? 'green' : 'mint'}>{CUSTOMER_STAGE_LABEL[e.stage]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </>
  );
}
