'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Campaign } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { CampaignForm, typeLabel } from '@/components/marketing/campaign-form';
import { Badge, Button, EmptyState, Modal } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDate, fmtMoneyMinor, humanise, MARKETING_TONE } from '@/lib/site';
import { useApi } from '@/lib/use-api';

export default function CampaignsPage() {
  const { api } = useSession();
  const router = useRouter();
  const state = useApi(() => api.request<Campaign[]>('GET', '/api/v1/marketing/campaigns'), [api]);
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader title="Campaigns" subtitle="Plan, get approval, share tracked links and see what they bring in." actions={<Button onClick={() => setAdding(true)}>New campaign</Button>} />
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No campaigns yet" body="A campaign groups links, posts, emails and spend, so you can see the leads it produced." action={<Button onClick={() => setAdding(true)}>Create a campaign</Button>} />)}>
        {(d) => <ul className="space-y-2">{d.map((c) => <li key={c.id}><Link href={`/marketing/campaigns/${c.id}`} className="card flex flex-wrap items-center justify-between gap-3 p-4 hover:border-secondary"><span><span className="block font-semibold">{c.name}</span><span className="text-sm text-muted">{c.type ? `${typeLabel(c.type)} · ` : ''}{humanise(c.objective)} · {fmtDate(c.startsOn)} to {fmtDate(c.endsOn)} · budget {fmtMoneyMinor(c.budgetMinor)}</span></span><Badge tone={MARKETING_TONE[c.status]}>{humanise(c.status)}</Badge></Link></li>)}</ul>}
      </DataState>
      <Modal open={adding} onClose={() => setAdding(false)} title="New campaign" wide><CampaignForm onDone={(c) => router.push(`/marketing/campaigns/${c.id}`)} /></Modal>
    </>
  );
}
