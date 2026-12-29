'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { Button, Field, Input, Select, Textarea } from '@/components/ui';
import { errorMessage, fieldErrorsOf, useSession } from '@/lib/session';

export function SupportForm() {
  const { api, me } = useSession();
  const [form, setForm] = useState({ email: '', subject: '', message: '', category: 'OTHER', website: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (me) setForm((f) => ({ ...f, email: f.email || me.profile.email })); }, [me]);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErrors({}); setError(null);
    try {
      const r = await api.request<{ ticketId: string }>('POST', '/api/v1/support', { ...form, website: form.website || undefined });
      setDone(r.ticketId);
    } catch (err) {
      setErrors(fieldErrorsOf(err)); setError(errorMessage(err));
    } finally { setBusy(false); }
  }
  if (done) return <p role="status" className="rounded-xl bg-mint/60 p-5">Thanks — your message was received (reference <strong>{done}</strong>). {me ? <>You can read our reply and answer in <Link href="/account/support" className="underline">your account</Link>.</> : <>We&apos;ll reply by email.</>}</p>;
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Your email" error={errors.email}>{(p) => <Input {...p} type="email" value={form.email} onChange={set('email')} />}</Field>
      <Field label="Topic" error={errors.category}>{(p) => (
        <Select {...p} value={form.category} onChange={set('category')}>
          <option value="ACCOUNT">Account</option><option value="LISTING">A listing</option><option value="PAYMENT">A payment</option>
          <option value="PRIVACY">Privacy / my data</option><option value="FRAUD_REPORT">Report a suspicious listing</option><option value="OTHER">Something else</option>
        </Select>
      )}</Field>
      <Field label="Subject" error={errors.subject}>{(p) => <Input {...p} value={form.subject} onChange={set('subject')} />}</Field>
      <Field label="Message" error={errors.message}>{(p) => <Textarea {...p} rows={6} value={form.message} onChange={set('message')} />}</Field>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" value={form.website} onChange={set('website')} aria-hidden />
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button type="submit" loading={busy}>Send message</Button>
    </form>
  );
}
