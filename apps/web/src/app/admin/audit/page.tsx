'use client';

import { useState } from 'react';
import type { AuditLog } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Button, EmptyState, Input, Select } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime } from '@/lib/site';

const KINDS = ['', 'property', 'lead', 'viewing', 'payment', 'cms', 'agency', 'agent', 'user', 'settings', 'media'];

export default function AuditPage() {
  const { api } = useSession();
  const [kind, setKind] = useState('');
  const [id, setId] = useState('');
  const [applied, setApplied] = useState({ kind: '', id: '' });
  const state = useApi(() => api.request<AuditLog[]>('GET', '/api/v1/admin/audit', undefined, { kind: applied.kind || undefined, id: applied.id || undefined }), [api, applied]);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <PageHeader title="Audit log" subtitle="Append-only record of sensitive actions (latest 200 for the filter)." />
      <form className="mb-5 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setApplied({ kind, id }); }}>
        <Select aria-label="Resource type" className="w-44" value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map((k) => <option key={k} value={k}>{k || 'All resources'}</option>)}</Select>
        <Input aria-label="Resource id" placeholder="Resource id" className="w-64" value={id} onChange={(e) => setId(e.target.value)} />
        <Button type="submit" variant="secondary">Filter</Button>
      </form>
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No entries" body="Nothing recorded for this filter." />)}>
        {(d) => (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {d.map((a) => (
              <li key={a.id} className="p-4 text-sm">
                <button className="flex w-full flex-wrap items-center justify-between gap-2 text-left" aria-expanded={open === a.id} onClick={() => setOpen(open === a.id ? null : a.id)}>
                  <span><strong>{a.action}</strong> · {a.resource.kind}/{a.resource.id}</span>
                  <span className="text-muted">{a.actorUid} · {fmtDateTime(a.at)}</span>
                </button>
                {open === a.id && <pre className="mt-3 max-h-80 overflow-auto rounded-xl bg-bg p-3 text-xs">{JSON.stringify({ roles: a.actorRoles, agencyId: a.agencyId, ip: a.ip, before: a.before, after: a.after }, null, 2)}</pre>}
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </>
  );
}
