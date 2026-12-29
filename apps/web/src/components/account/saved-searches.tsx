'use client';

import Link from 'next/link';
import type { SavedSearch } from '@dwell-east/domain';
import { DataState } from '@/components/layout/portal';
import { Button, EmptyState } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

const href = (s: SavedSearch) => `/properties?${new URLSearchParams(Object.entries(s.query).map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : String(v)]))}`;

export function SavedSearches() {
  const { api } = useSession();
  const state = useApi(() => api.me.savedSearches(), [api]);
  const { run, busy } = useRun();
  const act = async (fn: () => Promise<unknown>, ok: string) => { if (await run(fn, ok)) await state.reload(); };
  return (
    <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No saved searches" body="Search for homes, then choose “Save this search”. We can tell you when new ones match." action={<Link href="/properties" className="rounded-full bg-primary px-5 py-2.5 font-semibold text-on-primary">Search homes</Link>} />)}>
      {(d) => (
        <ul className="space-y-2">{d.map((s) => (
          <li key={s.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
            <Link href={href(s)} className="font-semibold hover:underline">{s.name}</Link>
            <span className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.alertsEnabled} disabled={busy} onChange={(e) => act(() => api.me.setSearchAlerts(s.id, e.target.checked), e.target.checked ? 'Alerts on' : 'Alerts off')} /> Alert me</label>
              <Button size="sm" variant="ghost" aria-label={`Delete ${s.name}`} disabled={busy} onClick={() => act(() => api.me.deleteSearch(s.id), 'Search deleted')}>Delete</Button>
            </span>
          </li>
        ))}</ul>
      )}
    </DataState>
  );
}
