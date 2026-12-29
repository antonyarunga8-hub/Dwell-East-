'use client';

import { useState, type FormEvent } from 'react';
import { REFERENCE_LOCATIONS, type MarketingEmail } from '@dwell-east/domain';
import { Button, Field, Input, Select, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useRun } from '@/lib/use-run';

const places = REFERENCE_LOCATIONS.filter((l) => l.level === 'NEIGHBOURHOOD').sort((a, b) => a.name.localeCompare(b.name));

export function EmailForm({ campaignId, email, onDone }: { campaignId: string; email?: MarketingEmail; onDone: () => void }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const locked = !!email && email.status !== 'DRAFT';
  const [f, setF] = useState({ subject: email?.subject ?? '', body: email?.body ?? '', kind: email?.segment.kind ?? 'ALL_OPTED_IN', listingType: email?.segment.listingType ?? '', locationSlug: email?.segment.locationSlug ?? '' });
  async function save(e: FormEvent) {
    e.preventDefault();
    const body = { campaignId, subject: f.subject, body: f.body, segment: { kind: f.kind, listingType: f.listingType || null, locationSlug: f.locationSlug || null } };
    if (await run(() => api.request(email ? 'PUT' : 'POST', `/api/v1/marketing/emails${email ? `/${email.id}` : ''}`, body), 'Email saved')) onDone();
  }
  return (
    <form onSubmit={save} noValidate>
      <fieldset disabled={locked} className="space-y-4">
        <Field label="Subject" error={errors.subject}>{(p) => <Input {...p} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} />}</Field>
        <Field label="Message" hint="Plain text. We add the campaign link and an unsubscribe link at the end." error={errors.body}>{(p) => <Textarea {...p} rows={9} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />}</Field>
        <Field label="Send to" hint="Only people who turned on marketing messages ever receive this">{(p) => <Select {...p} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as 'SAVED_SEARCH' })}><option value="ALL_OPTED_IN">Everyone who opted in</option><option value="SAVED_SEARCH">People with a matching saved search</option></Select>}</Field>
        {f.kind === 'SAVED_SEARCH' && <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Looking to">{(p) => <Select {...p} value={f.listingType} onChange={(e) => setF({ ...f, listingType: e.target.value as 'RENT' })}><option value="">Rent or buy</option><option value="RENT">Rent</option><option value="SALE">Buy</option></Select>}</Field>
          <Field label="In">{(p) => <Select {...p} value={f.locationSlug} onChange={(e) => setF({ ...f, locationSlug: e.target.value })}><option value="">Any neighbourhood</option>{places.map((l) => <option key={l.id} value={l.slug}>{l.name}</option>)}</Select>}</Field>
        </div>}
        {!locked && <div className="text-right"><Button type="submit" loading={busy}>Save draft</Button></div>}
      </fieldset>
    </form>
  );
}
