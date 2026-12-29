'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { PublicAgent, PublicProperty } from '@dwell-east/contracts';
import { upcomingViewingDates } from '@dwell-east/domain';
import { useSession, errorMessage, fieldErrorsOf } from '@/lib/session';
import { Button, Field, Input, Modal, Textarea, useToast } from '@/components/ui';
import { getAttribution } from '@/lib/attribution';
import { priceLabel } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { FavouriteButton } from './favourite-button';

/** Sticky contact panel on the property page: enquiry, viewing request, favourite and share. */
export function ContactPanel({ property, agent }: { property: PublicProperty; agent: PublicAgent | null }) {
  const [mode, setMode] = useState<'enquiry' | 'viewing' | null>(null);
  const available = property.status === 'AVAILABLE';
  const toast = useToast();

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: property.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast('Link copied', 'success');
      }
    } catch {
      /* user cancelled */
    }
  }

  return (
    <aside className="card sticky top-24 p-6">
      <p className="font-heading text-3xl font-extrabold text-primary">{priceLabel(property)}</p>
      <p className="mt-1 text-sm text-muted">Ref {property.reference}</p>
      {available ? (
        <div className="mt-5 grid gap-2.5">
          <Button size="lg" onClick={() => setMode('viewing')}>Request a viewing</Button>
          <Button size="lg" variant="secondary" onClick={() => setMode('enquiry')}>Send an enquiry</Button>
        </div>
      ) : (
        <p className="mt-5 rounded-[var(--radius-md)] bg-accent-soft px-4 py-3 text-sm text-accent-ink">This property is no longer taking enquiries. Browse similar homes below.</p>
      )}
      <div className="mt-3 flex gap-2">
        <FavouriteButton propertyId={property.id} />
        <Button variant="secondary" onClick={share} aria-label="Share this property">Share</Button>
      </div>
      {agent && (
        <div className="mt-6 flex items-center gap-3 border-t border-line pt-5">
          <div className="grid size-12 place-items-center rounded-full bg-mint font-bold text-primary" aria-hidden>{agent.displayName.slice(0, 1)}</div>
          <div className="min-w-0">
            <Link href={`/agents/${agent.slug}`} className="font-semibold hover:underline">{agent.displayName}</Link>
            <p className="text-sm text-muted">{agent.verification === 'VERIFIED' ? 'Verified agent' : 'Listing agent'}</p>
          </div>
        </div>
      )}
      <Modal open={mode === 'enquiry'} onClose={() => setMode(null)} title="Ask about this home">
        <EnquiryForm propertyId={property.id} onDone={() => setMode(null)} />
      </Modal>
      <Modal open={mode === 'viewing'} onClose={() => setMode(null)} title="Request a viewing">
        <ViewingForm propertyId={property.id} onDone={() => setMode(null)} />
      </Modal>
    </aside>
  );
}

function useContactDefaults() {
  const { me } = useSession();
  return { name: me?.profile.displayName ?? '', email: me?.profile.email ?? '', phone: me?.profile.phone ? `0${me.profile.phone.slice(3)}` : '' };
}

export function EnquiryForm({ propertyId, onDone }: { propertyId: string; onDone: () => void }) {
  const { api } = useSession();
  const toast = useToast();
  const d = useContactDefaults();
  const [form, setForm] = useState({ name: d.name, email: d.email, phone: d.phone, message: 'Hello, I am interested in this home. Is it still available?', consent: false, website: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const upd = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.consent) { setErrors({ consentToContact: 'Please agree to be contacted so the agent can reply.' }); return; }
    setBusy(true);
    setErrors({});
    try {
      await api.enquiries.create({ propertyId, name: form.name, email: form.email || undefined, phone: form.phone || undefined, message: form.message, consentToContact: true, website: form.website || undefined, source: 'WEB_ENQUIRY', attribution: getAttribution() });
      toast('Enquiry sent. The agent will be in touch soon.', 'success');
      onDone();
    } catch (err) {
      setErrors(fieldErrorsOf(err));
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <Field label="Your name" error={errors.name}>{(p) => <Input {...p} value={form.name} onChange={upd('name')} autoComplete="name" required />}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" error={errors.phone} hint="Kenyan mobile">{(p) => <Input {...p} value={form.phone} onChange={upd('phone')} inputMode="tel" autoComplete="tel" placeholder="0712 345 678" />}</Field>
        <Field label="Email" error={errors.email}>{(p) => <Input {...p} type="email" value={form.email} onChange={upd('email')} autoComplete="email" />}</Field>
      </div>
      <Field label="Message" error={errors.message}>{(p) => <Textarea {...p} value={form.message} onChange={upd('message')} required />}</Field>
      <input type="text" name="website" value={form.website} onChange={upd('website')} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={form.consent} onChange={upd('consent')} className="mt-1 size-4 accent-[#164E45]" />
        <span>I agree that Dwell East and the listing agent may contact me about this property, as described in the <Link href="/privacy" className="underline">privacy policy</Link>.</span>
      </label>
      {errors.consentToContact && <p className="text-sm text-danger">{errors.consentToContact}</p>}
      <Button type="submit" size="lg" loading={busy}>Send enquiry</Button>
    </form>
  );
}

export function ViewingForm({ propertyId, onDone }: { propertyId: string; onDone: () => void }) {
  const { api } = useSession();
  const toast = useToast();
  const d = useContactDefaults();
  const days = upcomingViewingDates(14);
  const [date, setDate] = useState(days[0]!);
  const [slot, setSlot] = useState('');
  const [form, setForm] = useState({ name: d.name, phone: d.phone, email: d.email, note: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const slots = useApi(() => api.slots(propertyId, date), [api, propertyId, date]);
  useEffect(() => setSlot(''), [date]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!slot) {
      setErrors({ startsAt: 'Choose a time' });
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      await api.viewings.request({ propertyId, startsAt: slot, name: form.name, phone: form.phone, email: form.email || undefined, note: form.note || undefined, attribution: getAttribution() });
      toast('Viewing requested. You will be notified when the agent confirms.', 'success');
      onDone();
    } catch (err) {
      setErrors(fieldErrorsOf(err));
      toast(errorMessage(err), 'error');
      void slots.reload(); // the time may just have been taken
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <div>
        <p className="field-label">Day</p>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {days.map((dd) => {
            const dt = new Date(`${dd}T12:00:00+03:00`);
            return (
              <button type="button" key={dd} onClick={() => setDate(dd)} aria-pressed={date === dd} className={`min-w-16 rounded-2xl border px-3 py-2 text-center text-sm ${date === dd ? 'border-primary bg-primary text-on-primary' : 'border-line hover:border-secondary'}`}>
                <span className="block text-xs opacity-80">{dt.toLocaleDateString('en-KE', { weekday: 'short', timeZone: 'Africa/Nairobi' })}</span>
                <span className="block font-semibold">{dt.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi' })}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <p className="field-label">Time (East Africa Time)</p>
        {slots.loading && <p className="text-sm text-muted" role="status">Checking free times…</p>}
        {slots.error && <p role="alert" className="text-sm text-danger">{slots.error} <button type="button" className="underline" onClick={slots.reload}>Try again</button></p>}
        {!slots.loading && slots.data?.slots.length === 0 && <p className="text-sm" role="status">No free times on this day. Please choose another.</p>}
        <div className="grid grid-cols-4 gap-2">
          {!slots.loading && slots.data?.slots.map((s) => (
            <button type="button" key={s} onClick={() => setSlot(s)} aria-pressed={slot === s} className={`rounded-full border py-2 text-sm ${slot === s ? 'border-primary bg-primary text-on-primary' : 'border-line hover:border-secondary'}`}>
              {new Date(s).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi' })}
            </button>
          ))}
        </div>
        {errors.startsAt && <p className="mt-1.5 text-sm text-danger">{errors.startsAt}</p>}
      </div>
      <Field label="Your name" error={errors.name}>{(p) => <Input {...p} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" error={errors.phone}>{(p) => <Input {...p} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" placeholder="0712 345 678" />}</Field>
        <Field label="Email (optional)" error={errors.email}>{(p) => <Input {...p} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</Field>
      </div>
      <Field label="Anything the agent should know? (optional)" error={errors.note}>{(p) => <Textarea {...p} rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />}</Field>
      <p className="text-xs text-muted">By requesting a viewing you agree to be contacted about this property.</p>
      <Button type="submit" size="lg" loading={busy}>Request viewing</Button>
    </form>
  );
}
