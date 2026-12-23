'use client';

import type { Agency, Agent } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, EmptyState, useToast } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDate, humanise } from '@/lib/site';

export default function AgenciesPage() {
  const { api } = useSession();
  const toast = useToast();
  const agencies = useApi(() => api.request<Agency[]>('GET', '/api/v1/admin/agencies'), [api]);
  const agents = useApi(() => api.request<Agent[]>('GET', '/api/v1/admin/agents'), [api]);
  async function decide(id: string, approve: boolean) {
    try { await api.request('POST', '/api/v1/admin/agencies', { agencyId: id, approve }); toast(approve ? 'Agency approved' : 'Agency suspended', 'success'); await agencies.reload(); await agents.reload(); }
    catch (e) { toast(errorMessage(e), 'error'); }
  }
  async function approveAgent(id: string) {
    try { await api.request('POST', '/api/v1/admin/agents', { agentId: id }); toast('Agent approved', 'success'); await agents.reload(); }
    catch (e) { toast(errorMessage(e), 'error'); }
  }
  return (
    <>
      <PageHeader title="Agencies & agents" subtitle="Approve agency applications and independent agents. Check registration details before approving." />
      <h2 className="mb-3 text-xl font-bold">Agencies</h2>
      <DataState state={agencies} empty={(d) => (d.length ? null : <EmptyState title="No agencies" body="Agency applications will appear here." />)}>
        {(d) => (
          <ul className="space-y-2">
            {d.map((a) => (
              <li key={a.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                <div><p className="font-semibold">{a.name}</p><p className="text-sm text-muted">{a.email} · +{a.phone}{a.registrationNumber ? ` · Reg ${a.registrationNumber}` : ''} · applied {fmtDate(a.createdAt)}</p></div>
                <div className="flex items-center gap-2">
                  <Badge tone={a.status === 'ACTIVE' ? 'green' : a.status === 'PENDING_APPROVAL' ? 'orange' : 'red'}>{humanise(a.status)}</Badge>
                  {a.status !== 'ACTIVE' && <Button size="sm" onClick={() => decide(a.id, true)}>Approve</Button>}
                  {a.status !== 'SUSPENDED' && <Button size="sm" variant="ghost" onClick={() => decide(a.id, false)}>{a.status === 'ACTIVE' ? 'Suspend' : 'Reject'}</Button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </DataState>
      <h2 className="mb-3 mt-10 text-xl font-bold">Agents</h2>
      <DataState state={agents} empty={(d) => (d.length ? null : <EmptyState title="No agents" body="Agents appear after agency approval or independent applications." />)}>
        {(d) => (
          <ul className="space-y-2">
            {d.map((a) => (
              <li key={a.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                <div><p className="font-semibold">{a.displayName}</p><p className="text-sm text-muted">{a.email} · {a.agencyId ? 'Agency member' : 'Independent'}{a.licenceNumber ? ` · Licence ${a.licenceNumber}` : ''}</p></div>
                <div className="flex items-center gap-2">
                  <Badge tone={a.active ? 'green' : 'orange'}>{a.active ? 'Active' : 'Pending / inactive'}</Badge>
                  {!a.active && !a.agencyId && <Button size="sm" onClick={() => approveAgent(a.id)}>Approve</Button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </>
  );
}
