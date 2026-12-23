'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { REFERENCE_LOCATIONS, type Agency, type Agent } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, cx, Field, Input, Textarea, useToast } from '@/components/ui';
import { errorMessage, fieldErrorsOf, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { humanise } from '@/lib/site';

const hoods = REFERENCE_LOCATIONS.filter((l) => l.level === 'NEIGHBOURHOOD');

export default function AgentProfilePage() {
  const { api } = useSession();
  const toast = useToast();
  const state = useApi(() => api.request<{ agent: Agent; agency: Agency | null } | null>('GET', '/api/v1/agent/profile'), [api]);
  const [f, setF] = useState({ displayName: '', bio: '', phone: '', licenceNumber: '', acceptingLeads: true, serviceLocationIds: [] as string[] });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const a = state.data?.agent;
    if (a) setF({ displayName: a.displayName, bio: a.bio, phone: a.phone, licenceNumber: a.licenceNumber ?? '', acceptingLeads: a.acceptingLeads, serviceLocationIds: a.serviceLocationIds });
  }, [state.data]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErrors({});
    try { await api.request('PUT', '/api/v1/agent/profile', { ...f, licenceNumber: f.licenceNumber || undefined }); toast('Profile saved', 'success'); await state.reload(); }
    catch (err) { setErrors(fieldErrorsOf(err)); toast(errorMessage(err), 'error'); } finally { setBusy(false); }
  }

  return (
    <DataState state={state}>
      {(d) => !d ? <p className="text-muted">No agent profile yet. <Link className="underline" href="/for-agents">Apply here</Link>.</p> : (
        <>
          <PageHeader title="Your agent profile" subtitle={<>{d.agency ? `Member of ${d.agency.name}` : 'Independent agent'} · <Link className="underline" href={`/agents/${d.agent.slug}`}>Public page</Link></>} actions={<><Badge tone={d.agent.active ? 'green' : 'orange'}>{d.agent.active ? 'Active' : 'Pending approval'}</Badge><Badge tone={d.agent.verification === 'VERIFIED' ? 'green' : 'neutral'}>{humanise(d.agent.verification)}</Badge></>} />
          <form onSubmit={save} className="card space-y-4 p-6">
            <Field label="Display name" error={errors.displayName}>{(p) => <Input {...p} value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} />}</Field>
            <Field label="Phone (shown to customers on available listings)" error={errors.phone}>{(p) => <Input {...p} type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />}</Field>
            <Field label="Licence / EARB number (optional)" hint="Changing it resets verification" error={errors.licenceNumber}>{(p) => <Input {...p} value={f.licenceNumber} onChange={(e) => setF({ ...f, licenceNumber: e.target.value })} />}</Field>
            <Field label="Bio" error={errors.bio}>{(p) => <Textarea {...p} rows={5} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />}</Field>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Areas you cover</legend>
              <div className="flex flex-wrap gap-2">
                {hoods.map((l) => {
                  const on = f.serviceLocationIds.includes(l.id);
                  return <button type="button" key={l.id} aria-pressed={on} onClick={() => setF({ ...f, serviceLocationIds: on ? f.serviceLocationIds.filter((x) => x !== l.id) : [...f.serviceLocationIds, l.id] })} className={cx('rounded-full border px-3 py-1 text-sm', on ? 'border-primary bg-primary text-on-primary' : 'border-line')}>{l.name}</button>;
                })}
              </div>
            </fieldset>
            <label className="flex items-center gap-2"><input type="checkbox" checked={f.acceptingLeads} onChange={(e) => setF({ ...f, acceptingLeads: e.target.checked })} /> Accepting new leads</label>
            <Button type="submit" loading={busy}>Save profile</Button>
          </form>
        </>
      )}
    </DataState>
  );
}
