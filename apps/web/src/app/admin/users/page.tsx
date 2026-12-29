'use client';

import { useState } from 'react';
import { ROLES, type Role, type UserProfile } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, Input, Modal, useToast } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDate, humanise } from '@/lib/site';

export default function UsersPage() {
  const { api, can, me } = useSession();
  const toast = useToast();
  const state = useApi(() => api.request<UserProfile[]>('GET', '/api/v1/admin/users'), [api]);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!editing) return;
    setBusy(true);
    try { await api.request('POST', '/api/v1/admin/users', { uid: editing.uid, roles }); toast('Roles updated', 'success'); setEditing(null); await state.reload(); }
    catch (e) { toast(errorMessage(e), 'error'); } finally { setBusy(false); }
  }
  return (
    <>
      <PageHeader title="Users & roles" subtitle="Role changes are enforced server-side, limited to roles you may grant, and audited." actions={<Input aria-label="Search users" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />} />
      <DataState state={state}>
        {(d) => (
          <div role="region" aria-label="Users table" tabIndex={0} className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-muted"><tr><th className="p-3">User</th><th className="p-3">Roles</th><th className="p-3">Status</th><th className="p-3">Joined</th><th className="p-3" /></tr></thead>
              <tbody>
                {d.filter((u) => !q || `${u.displayName} ${u.email}`.toLowerCase().includes(q.toLowerCase())).map((u) => (
                  <tr key={u.uid} className="border-b border-line/60 last:border-0">
                    <td className="p-3"><p className="font-semibold">{u.displayName}</p><p className="text-xs text-muted">{u.email}</p></td>
                    <td className="p-3"><div className="flex flex-wrap gap-1">{u.roles.map((r) => <Badge key={r} tone={r.includes('ADMIN') ? 'orange' : 'neutral'}>{humanise(r)}</Badge>)}</div></td>
                    <td className="p-3"><Badge tone={u.status === 'ACTIVE' ? 'green' : 'red'}>{humanise(u.status)}</Badge></td>
                    <td className="p-3 text-muted">{fmtDate(u.createdAt)}</td>
                    <td className="p-3">{(can('user:manage') || can('role:assign')) && u.uid !== me?.profile.uid && <Button size="sm" variant="ghost" onClick={() => { setEditing(u); setRoles(u.roles); }}>Edit roles</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DataState>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={`Roles for ${editing?.displayName ?? ''}`}>
        <div className="space-y-2">
          {ROLES.map((r) => (
            <label key={r} className="flex items-center gap-3"><input type="checkbox" checked={roles.includes(r)} onChange={(e) => setRoles(e.target.checked ? [...roles, r] : roles.filter((x) => x !== r))} /> {humanise(r)}</label>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Agent and agency-admin roles are normally granted through agency approval and invitations.</p>
        <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button loading={busy} disabled={!roles.length} onClick={save}>Save roles</Button></div>
      </Modal>
    </>
  );
}
