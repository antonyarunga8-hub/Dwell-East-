'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Property } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, EmptyState, Tabs } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDate, humanise, priceLabel, PROPERTY_STATUS_TONE } from '@/lib/site';


export default function ListingsPage() {
  const { api, can } = useSession();
  const [scope, setScope] = useState<'own' | 'agency'>('own');
  const state = useApi(() => api.request<Property[]>('GET', '/api/v1/agent/listings', undefined, { scope }), [api, scope]);
  return (
    <>
      <PageHeader
        title="Listings"
        subtitle="Every listing is reviewed before it goes live."
        actions={<>
          {can('property:update:agency') && <Tabs value={scope} onChange={setScope} items={[{ value: 'own', label: 'Mine' }, { value: 'agency', label: 'Agency' }]} />}
          <Link href="/agent/listings/new" className="rounded-full bg-primary px-5 py-2.5 font-semibold text-on-primary">Add listing</Link>
        </>}
      />
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No listings yet" body="Add your first property. It stays private as a draft until you submit it for review." />)}>
        {(d) => (
          <div role="region" aria-label="Listings table" tabIndex={0} className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-muted"><tr><th className="p-4">Listing</th><th className="p-4">Price</th><th className="p-4">Status</th><th className="p-4">Updated</th></tr></thead>
              <tbody>
                {d.map((p) => (
                  <tr key={p.id} className="border-b border-line/60 last:border-0 hover:bg-bg">
                    <td className="p-4"><Link href={`/agent/listings/${p.id}`} className="font-semibold hover:underline">{p.title}</Link><p className="text-xs text-muted">{p.reference} · {p.locationLabel}</p></td>
                    <td className="p-4">{priceLabel(p)}</td>
                    <td className="p-4"><Badge tone={PROPERTY_STATUS_TONE[p.status]}>{humanise(p.status)}</Badge>{p.featured && <Badge tone="orange" className="ml-1">Featured</Badge>}</td>
                    <td className="p-4 text-muted">{fmtDate(p.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DataState>
    </>
  );
}
