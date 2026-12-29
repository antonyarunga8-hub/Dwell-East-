'use client';

import { useState, type FormEvent } from 'react';
import { LEAD_SOURCES, type Lead, type Property } from '@dwell-east/domain';
import type { ManualLeadBody } from '@dwell-east/validation';
import { Button, Field, Input, Select, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { humanise } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

/** Sources the website records by itself; offering them here would spoil the marketing figures. */
const AUTOMATIC = ['WEB_ENQUIRY', 'MOBILE_ENQUIRY', 'VIEWING_REQUEST'];

export function NewLead({ onDone }: { onDone: (l: Lead) => void }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const listings = useApi(() => api.request<Property[]>('GET', '/api/v1/agent/listings'), [api]);
  const sources = LEAD_SOURCES.filter((s) => !AUTOMATIC.includes(s));
  const [f, setF] = useState({ name: '', phone: '', email: '', source: sources[0]!, propertyId: '', note: '', consent: false });
  async function save(e: FormEvent) {
    e.preventDefault();
    let lead: Lead | null = null;
    const body = { name: f.name, phone: f.phone || undefined, email: f.email || undefined, source: f.source, propertyId: f.propertyId || undefined, note: f.note || undefined, consentToContact: f.consent as true } satisfies ManualLeadBody;
    if (await run(async () => { lead = await api.crm.createLead(body); }, 'Lead added')) onDone(lead!);
  }
  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <Field label="Name" error={errors.name}>{(p) => <Input {...p} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" hint="A phone number or an email is required" error={errors.phone}>{(p) => <Input {...p} inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />}</Field>
        <Field label="Email" error={errors.email}>{(p) => <Input {...p} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />}</Field>
        <Field label="Where they came from">{(p) => <Select {...p} value={f.source} onChange={(e) => setF({ ...f, source: e.target.value as typeof f.source })}>{sources.map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</Select>}</Field>
        <Field label="Interested in (optional)" error={listings.error ? 'Listings could not be loaded' : errors.propertyId}>{(p) => <Select {...p} value={f.propertyId} onChange={(e) => setF({ ...f, propertyId: e.target.value })}><option value="">No listing yet</option>{listings.data?.filter((l) => l.status === 'AVAILABLE').map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</Select>}</Field>
      </div>
      <Field label="Note (optional)">{(p) => <Textarea {...p} rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />}</Field>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} /> This person agreed to be contacted by us</label>
      <div className="text-right"><Button type="submit" loading={busy} disabled={!f.consent}>Add lead</Button></div>
    </form>
  );
}
