'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Page, PublicProperty } from '@dwell-east/contracts';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Button, EmptyState, useToast } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { priceLabel } from '@/lib/site';

export default function FeaturedListingsPage() {
  const { api } = useSession();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const state = useApi(() => api.request<Page<PublicProperty>>('GET', '/api/v1/properties', undefined, { page, sort: 'newest' }), [api, page]);
  async function toggle(p: PublicProperty) {
    try { await api.request('POST', `/api/v1/admin/properties/${p.id}/featured`, { featured: !p.featured }); toast(p.featured ? 'Removed from featured' : 'Featured on the homepage', 'success'); await state.reload(); }
    catch (e) { toast(errorMessage(e), 'error'); }
  }
  return (
    <>
      <PageHeader title="Featured listings" subtitle="Choose real, available listings for the homepage. Only AVAILABLE listings can be featured." />
      <DataState state={state} empty={(d) => (d.items.length ? null : <EmptyState title="No available listings" body="Approve listings first." />)}>
        {(d) => (
          <>
            <ul className="space-y-2">
              {d.items.map((p) => (
                <li key={p.id} className="card flex items-center justify-between gap-3 p-4">
                  <div><Link href={`/property/${p.slug}`} className="font-semibold hover:underline">{p.title}</Link><p className="text-sm text-muted">{p.reference} · {priceLabel(p)}</p></div>
                  <Button size="sm" variant={p.featured ? 'accent' : 'secondary'} onClick={() => toggle(p)}>{p.featured ? '★ Featured' : 'Feature'}</Button>
                </li>
              ))}
            </ul>
            {d.totalPages > 1 && <div className="mt-6 flex justify-center gap-3"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= d.totalPages} onClick={() => setPage(page + 1)}>Next</Button></div>}
          </>
        )}
      </DataState>
    </>
  );
}
