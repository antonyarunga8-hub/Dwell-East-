'use client';

import Link from 'next/link';
import { useState } from 'react';
import { SavedSearches } from '@/components/account/saved-searches';
import { DataState, PageHeader } from '@/components/layout/portal';
import { PropertyGrid } from '@/components/property/property-card';
import { EmptyState, Tabs } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';

export default function SavedPage() {
  const { api } = useSession();
  const [tab, setTab] = useState<'homes' | 'searches'>('homes');
  const state = useApi(() => api.me.favourites(), [api]);
  return (
    <>
      <PageHeader title="Saved" subtitle={tab === 'homes' ? 'Homes you’ve shortlisted. Unavailable homes drop off automatically.' : 'Searches you can run again, with alerts for new homes.'} actions={<Tabs value={tab} onChange={setTab} items={[{ value: 'homes', label: 'Homes' }, { value: 'searches', label: 'Searches' }]} />} />
      {tab === 'searches' ? <SavedSearches /> : <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="Nothing saved yet" body="Tap the heart on any home to keep it here." action={<Link href="/properties" className="rounded-full bg-primary px-5 py-2.5 font-semibold text-on-primary">Browse homes</Link>} />)}>
        {(d) => <PropertyGrid items={d} />}
      </DataState>}
    </>
  );
}
