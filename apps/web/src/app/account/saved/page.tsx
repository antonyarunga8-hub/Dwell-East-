'use client';

import Link from 'next/link';
import { DataState, PageHeader } from '@/components/layout/portal';
import { PropertyGrid } from '@/components/property/property-card';
import { EmptyState } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';

export default function SavedPage() {
  const { api } = useSession();
  const state = useApi(() => api.me.favourites(), [api]);
  return (
    <>
      <PageHeader title="Saved homes" subtitle="Homes you've shortlisted. Unavailable homes drop off automatically." />
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="Nothing saved yet" body="Tap the heart on any home to keep it here." action={<Link href="/properties" className="rounded-full bg-primary px-5 py-2.5 font-semibold text-on-primary">Browse homes</Link>} />)}>
        {(d) => <PropertyGrid items={d} />}
      </DataState>
    </>
  );
}
