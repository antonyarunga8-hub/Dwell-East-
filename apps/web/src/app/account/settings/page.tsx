'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { PageHeader } from '@/components/layout/portal';
import { Button, Field, Input, Modal, Textarea, useToast } from '@/components/ui';
import { DEV_AUTH, errorMessage, fieldErrorsOf, useSession } from '@/lib/session';
import { authErrorMessage, changePassword } from '@/lib/auth-actions';
import { fmtDate } from '@/lib/site';

type Prefs = { IN_APP: boolean; EMAIL: boolean; WHATSAPP: boolean; PUSH: boolean; marketing: boolean };

export default function SettingsPage() {
  const { me, api, refresh, signOut, firebaseUser } = useSession();
  const toast = useToast();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [wa, setWa] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ current: '', next: '' });
  const [delOpen, setDelOpen] = useState(false);
  const [delReason, setDelReason] = useState('');

  useEffect(() => {
    if (!me) return;
    setName(me.profile.displayName);
    setPhone(me.profile.phone ?? '');
    setPrefs(me.profile.notificationPreferences);
    setWa(me.profile.whatsappOptIn.granted);
  }, [me]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      await api.me.update({ displayName: name, phone: phone || null, notificationPreferences: prefs ?? undefined, whatsappOptIn: wa });
      await refresh();
      toast('Settings saved', 'success');
    } catch (err) { setErrors(fieldErrorsOf(err)); toast(errorMessage(err), 'error'); } finally { setBusy(false); }
  }

  async function updatePassword(e: FormEvent) {
    e.preventDefault();
    if (pw.next.length < 8) return toast('Use at least 8 characters', 'error');
    try { await changePassword(pw.current, pw.next); setPw({ current: '', next: '' }); toast('Password updated', 'success'); } catch (err) { toast(authErrorMessage(err), 'error'); }
  }

  async function requestDeletion() {
    try {
      await api.me.requestDeletion(delReason || undefined);
      setDelOpen(false);
      toast('Deletion request received. We will confirm by email.', 'success');
      await refresh();
    } catch (err) { toast(errorMessage(err), 'error'); }
  }

  const toggle = (k: keyof Prefs, label: string, hint?: string) => (
    <label className="flex items-start justify-between gap-4 py-3">
      <span><span className="font-medium">{label}</span>{hint && <span className="block text-sm text-muted">{hint}</span>}</span>
      <input type="checkbox" className="mt-1 size-5 accent-[var(--color-primary)]" checked={!!prefs?.[k]} onChange={(e) => setPrefs((p) => (p ? { ...p, [k]: e.target.checked } : p))} />
    </label>
  );

  if (!me) return null;
  return (
    <>
      <PageHeader title="Settings & privacy" />
      <form onSubmit={save} className="space-y-8">
        <section className="card space-y-4 p-6">
          <h2 className="text-xl font-bold">Profile</h2>
          <Field label="Name" error={errors.displayName}>{(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Phone" hint="Kenyan mobile number" error={errors.phone}>{(p) => <Input {...p} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />}</Field>
          <p className="text-sm text-muted">Email: {me.profile.email}</p>
        </section>
        <section className="card divide-y divide-line p-6">
          <h2 className="pb-2 text-xl font-bold">Notifications</h2>
          {toggle('EMAIL', 'Email updates', 'Enquiry replies, viewing confirmations, payment receipts')}
          {toggle('PUSH', 'Mobile push notifications')}
          {toggle('marketing', 'New homes and guides', 'Occasional marketing messages')}
          <label className="flex items-start justify-between gap-4 py-3">
            <span><span className="font-medium">WhatsApp messages</span><span className="block text-sm text-muted">I agree to receive viewing and enquiry updates on WhatsApp at my phone number. You can withdraw at any time.</span></span>
            <input type="checkbox" className="mt-1 size-5 accent-[var(--color-primary)]" checked={wa} onChange={(e) => setWa(e.target.checked)} />
          </label>
        </section>
        <Button type="submit" loading={busy}>Save changes</Button>
      </form>

      {!DEV_AUTH && firebaseUser && (
        <form onSubmit={updatePassword} className="card mt-8 space-y-4 p-6">
          <h2 className="text-xl font-bold">Password</h2>
          <Field label="Current password">{(p) => <Input {...p} type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />}</Field>
          <Field label="New password" hint="At least 8 characters">{(p) => <Input {...p} type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />}</Field>
          <Button type="submit" variant="secondary">Update password</Button>
        </form>
      )}

      <section className="card mt-8 p-6">
        <h2 className="text-xl font-bold">Your data</h2>
        {me.profile.consents && <p className="mt-2 text-sm text-muted">Terms ({me.profile.consents.termsVersion}) and privacy policy accepted {fmtDate(me.profile.consents.acceptedAt)}.</p>}
        <p className="mt-2 text-sm text-muted">To request a copy of your data or a correction, contact <a className="underline" href="/support">support</a> and choose &ldquo;Privacy&rdquo;.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="danger" onClick={() => setDelOpen(true)} disabled={me.profile.status === 'DELETION_REQUESTED'}>{me.profile.status === 'DELETION_REQUESTED' ? 'Deletion requested' : 'Delete my account'}</Button>
          <Button variant="ghost" onClick={() => void signOut()}>Sign out</Button>
        </div>
      </section>

      <Modal open={delOpen} onClose={() => setDelOpen(false)} title="Delete your account?">
        <p className="text-muted">We&apos;ll delete your profile, saved homes and preferences. Records we must keep by law (such as payment records) are retained for the required period, then deleted.</p>
        <Field label="Anything we should know? (optional)">{(p) => <Textarea {...p} value={delReason} onChange={(e) => setDelReason(e.target.value)} />}</Field>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDelOpen(false)}>Cancel</Button>
          <Button variant="danger" onClick={requestDeletion}>Request deletion</Button>
        </div>
      </Modal>
    </>
  );
}
