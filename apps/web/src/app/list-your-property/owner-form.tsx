'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { SOURCING_CONTACT_ROLES } from '@dwell-east/domain';
import type { OwnerEnquiryBody } from '@dwell-east/validation';
import { HomeFields, emptyHome, homeBody } from '@/components/property/home-fields';
import { Button, Field, Input, Select, Textarea } from '@/components/ui';
import { getAttribution } from '@/lib/attribution';
import { errorMessage, fieldErrorsOf, useSession } from '@/lib/session';

const ROLE_LABEL = { OWNER: 'The owner', LANDLORD: 'The landlord', AUTHORISED_REPRESENTATIVE: 'Acting for the owner', CARETAKER: 'The caretaker' } as const;

export function OwnerForm() {
  const { api, me } = useSession();
  const [home, setHome] = useState(emptyHome);
  const [f, setF] = useState({ name: '', phone: '', email: '', role: 'OWNER' as OwnerEnquiryBody['role'], notes: '', website: '', consent: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (me) setF((x) => ({ ...x, name: x.name || me.profile.displayName, email: x.email || me.profile.email, phone: x.phone || (me.profile.phone ? `0${me.profile.phone.slice(3)}` : '') })); }, [me]);
  const set = (k: 'name' | 'phone' | 'email' | 'notes' | 'website') => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({}); setError(null);
    if (!f.consent) { setErrors({ consentToContact: 'Please agree to be contacted about your property.' }); return; }
    setBusy(true);
    try {
      const r = await api.ownerEnquiry({ ...homeBody(home), name: f.name, phone: f.phone, email: f.email || undefined, role: f.role, notes: f.notes || undefined, website: f.website || undefined, consentToContact: true, attribution: getAttribution() });
      setDone(r.reference);
    } catch (err) { setErrors(fieldErrorsOf(err)); setError(errorMessage(err)); } finally { setBusy(false); }
  }
  if (done) return (
    <div role="status">
      <h2 className="text-2xl font-bold">Thank you. We have your details.</h2>
      <p className="mt-3">Our sourcing team will contact you to confirm them. Your reference is <strong>{done}</strong>.</p>
      <p className="mt-3 text-muted">We will never ask you to pay to be listed through this form.</p>
    </div>
  );
  return (
    <form onSubmit={submit} className="space-y-7" noValidate>
      <fieldset><legend className="mb-4 text-xl font-bold">Your property</legend><HomeFields value={home} onChange={setHome} errors={errors} /></fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-xl font-bold">Your details</legend>
        <Field label="Your name" error={errors.name}>{(p) => <Input {...p} autoComplete="name" value={f.name} onChange={set('name')} />}</Field>
        <Field label="You are" error={errors.role}>{(p) => <Select {...p} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as OwnerEnquiryBody['role'] })}>{SOURCING_CONTACT_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>}</Field>
        <Field label="Phone" hint="Kenyan mobile" error={errors.phone}>{(p) => <Input {...p} inputMode="tel" autoComplete="tel" placeholder="0712 345 678" value={f.phone} onChange={set('phone')} />}</Field>
        <Field label="Email (optional)" error={errors.email}>{(p) => <Input {...p} type="email" autoComplete="email" value={f.email} onChange={set('email')} />}</Field>
        <div className="sm:col-span-2"><Field label="Anything else we should know? (optional)" error={errors.notes}>{(p) => <Textarea {...p} rows={3} value={f.notes} onChange={set('notes')} />}</Field></div>
      </fieldset>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" value={f.website} onChange={set('website')} aria-hidden />
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} /><span>I agree that Dwell East may contact me about this property, as described in the <Link href="/privacy" className="underline">privacy policy</Link>.</span></label>
      {(errors.consentToContact || error) && <p role="alert" className="text-sm text-danger">{errors.consentToContact ?? error}</p>}
      <Button type="submit" size="lg" loading={busy}>Send details</Button>
    </form>
  );
}
