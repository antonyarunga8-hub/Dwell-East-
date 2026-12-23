'use client';

import { useState, type FormEvent } from 'react';
import type { Agent, AgencyInvitation } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, Field, Input, Select, useToast } from '@/components/ui';
import { errorMessage, fieldErrorsOf, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDate, humanise } from '@/lib/site';

export default function TeamPage() {
  const { api, me } = useSession();
  const toast = useToast();
  const state = useApi(() => api.request<{ agents: Agent[]; invitations: AgencyInvitation[] }>('GET', '/api/v1/agencies/members'), [api]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'AGENT' | 'AGENCY_ADMIN'>('AGENT');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function invite(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErrors({}); setLink(null);
    try {
      const r = await api.request<{ acceptUrl: string }>('POST', '/api/v1/agencies/members', { email, role });
      setLink(`${window.location.origin}${r.acceptUrl}`);
      setEmail('');
      toast('Invitation created', 'success');
      await state.reload();
    } catch (err) { setErrors(fieldErrorsOf(err)); toast(errorMessage(err), 'error'); } finally { setBusy(false); }
  }
  async function toggle(a: Agent) {
    try { await api.request('POST', `/api/v1/agents/${a.id}/active`, { active: !a.active }); await state.reload(); } catch (e) { toast(errorMessage(e), 'error'); }
  }

  return (
    <>
      <PageHeader title="Team" subtitle="Agents in your agency. Leads are only routed to active agents accepting leads." />
      <form onSubmit={invite} className="card mb-8 grid gap-3 p-6 md:grid-cols-[1fr_180px_auto] md:items-end">
        <Field label="Invite by email" error={errors.email}>{(p) => <Input {...p} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Role">{(p) => <Select {...p} value={role} onChange={(e) => setRole(e.target.value as typeof role)}><option value="AGENT">Agent</option><option value="AGENCY_ADMIN">Agency admin</option></Select>}</Field>
        <Button type="submit" loading={busy}>Send invitation</Button>
        {link && (
          <div className="rounded-xl bg-mint/50 p-3 text-sm md:col-span-3">
            Invitation link (valid 7 days{' '}— also emailed when email delivery is configured):
            <div className="mt-1 flex gap-2"><code className="min-w-0 flex-1 truncate rounded bg-surface px-2 py-1">{link}</code><Button type="button" size="sm" variant="secondary" onClick={() => navigator.clipboard.writeText(link).then(() => toast('Copied', 'success'))}>Copy</Button></div>
          </div>
        )}
      </form>
      <DataState state={state}>
        {({ agents, invitations }) => (
          <>
            <ul className="space-y-2">
              {agents.map((a) => (
                <li key={a.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                  <div><p className="font-semibold">{a.displayName}</p><p className="text-sm text-muted">{a.email} · {a.acceptingLeads ? 'Accepting leads' : 'Not accepting leads'}</p></div>
                  <div className="flex items-center gap-2">
                    <Badge tone={a.verification === 'VERIFIED' ? 'green' : 'neutral'}>{humanise(a.verification)}</Badge>
                    <Badge tone={a.active ? 'green' : 'neutral'}>{a.active ? 'Active' : 'Inactive'}</Badge>
                    {a.uid !== me?.profile.uid && <Button size="sm" variant="ghost" onClick={() => toggle(a)}>{a.active ? 'Deactivate' : 'Activate'}</Button>}
                  </div>
                </li>
              ))}
            </ul>
            {invitations.length > 0 && (
              <section className="mt-8">
                <h2 className="text-lg font-bold">Pending invitations</h2>
                <ul className="mt-3 space-y-1 text-sm">{invitations.map((i) => <li key={i.id}>{i.email} · {humanise(i.role)} · expires {fmtDate(i.expiresAt)}</li>)}</ul>
              </section>
            )}
          </>
        )}
      </DataState>
    </>
  );
}
