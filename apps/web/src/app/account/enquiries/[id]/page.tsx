'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { CUSTOMER_STAGE_LABEL, fmtDateTime } from '@/lib/site';

export default function EnquiryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { api } = useSession();
  const state = useApi(() => api.me.enquiry(id), [api, id]);
  return (
    <DataState state={state}>
      {({ enquiry, history }) => (
        <>
          <PageHeader title={enquiry?.property?.title ?? 'Enquiry'} subtitle={<Link href="/account/enquiries" className="underline">All enquiries</Link>} actions={enquiry && <Badge tone="mint">{CUSTOMER_STAGE_LABEL[enquiry.stage]}</Badge>} />
          {enquiry?.property && <Link href={`/property/${enquiry.property.slug}`} className="mb-6 inline-block font-semibold text-secondary underline">View the listing</Link>}
          <ol className="relative space-y-5 border-l-2 border-line pl-6">
            {history.map((h) => (
              <li key={h.id}>
                <span className="absolute -left-[7px] mt-1.5 size-3 rounded-full bg-secondary" aria-hidden />
                <p className="font-semibold">{h.summary}</p>
                {h.body && <p className="mt-1 whitespace-pre-line text-muted">{h.body}</p>}
                <p className="mt-1 text-xs text-muted">{fmtDateTime(h.at)}</p>
              </li>
            ))}
            {history.length === 0 && <li className="text-muted">No updates yet. The agent will be in touch.</li>}
          </ol>
        </>
      )}
    </DataState>
  );
}
