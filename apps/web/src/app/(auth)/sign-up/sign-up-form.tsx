'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { AuthShell } from '@/components/auth/auth-shell';
import dynamic from 'next/dynamic';
import { Button, Field, Input, useToast } from '@/components/ui';
import { DEV_AUTH, errorMessage, fieldErrorsOf, useSession } from '@/lib/session';
import { firebaseConfigured } from '@/lib/firebase-client';
import { authErrorMessage, reloadUser, resendVerification, signUpWithEmail } from '@/lib/auth-actions';
import { safeNext } from '../sign-in/sign-in-form';

/** The condition is fixed at build time, so no page of a real build loads the picker. */
const DevPicker = process.env.NEXT_PUBLIC_DEV_AUTH === 'true' ? dynamic(() => import('@/components/auth/dev-picker').then((m) => m.DevPicker)) : null;

export function SignUpForm() {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const { status, api, refresh, firebaseUser } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === 'signed-in') router.replace(next);
  }, [status, next, router]);

  const completing = status === 'needs-registration';

  async function createAccount(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setErrors({ password: 'Use at least 8 characters' });
    setBusy(true);
    try {
      await signUpWithEmail(email, password);
      toast('Check your inbox to verify your email', 'success');
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function complete(e: FormEvent) {
    e.preventDefault();
    if (!terms) { setErrors({ acceptTerms: 'Please accept the Terms and Privacy policy to continue.' }); return; }
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      await api.me.completeRegistration({ displayName: name, phone: phone || undefined, acceptTerms: true, marketingOptIn: marketing });
      await refresh();
      toast('Welcome to Dwell East', 'success');
      router.replace(next);
    } catch (err) {
      setErrors(fieldErrorsOf(err));
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (completing && firebaseUser && !firebaseUser.emailVerified) {
    return (
      <AuthShell title="Verify your email" subtitle={`We sent a verification link to ${firebaseUser.email ?? 'your inbox'}.`}>
        <div className="space-y-3">
          <Button className="w-full" loading={busy} onClick={async () => {
            setBusy(true);
            const ok = await reloadUser().catch(() => false);
            setBusy(false);
            if (ok) await refresh(); else toast('Not verified yet — open the link in the email first', 'error');
          }}>I&apos;ve verified my email</Button>
          <Button variant="secondary" className="w-full" onClick={() => resendVerification().then(() => toast('Verification email sent', 'success')).catch((e) => toast(authErrorMessage(e), 'error'))}>Resend email</Button>
        </div>
      </AuthShell>
    );
  }

  if (completing) {
    return (
      <AuthShell title="A few details" subtitle={firebaseUser?.email ? `Signed in as ${firebaseUser.email}` : undefined}>
        <form onSubmit={complete} className="space-y-4" noValidate>
          <Field label="Your name" error={errors.displayName}>{(p) => <Input {...p} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Phone (optional)" hint="Kenyan mobile, e.g. 0712 345 678" error={errors.phone}>{(p) => <Input {...p} type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />}</Field>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1 size-4 accent-[var(--color-primary)]" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
            <span>I accept the <Link href="/terms" className="underline" target="_blank">Terms</Link> and <Link href="/privacy" className="underline" target="_blank">Privacy policy</Link>.</span>
          </label>
          {errors.acceptTerms && <p className="text-sm text-danger">{errors.acceptTerms}</p>}
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1 size-4 accent-[var(--color-primary)]" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
            <span>Send me occasional updates about new homes and guides (optional, unsubscribe anytime).</span>
          </label>
          {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
          <Button type="submit" className="w-full" loading={busy}>Finish</Button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" subtitle={<>Already have one? <Link className="font-semibold text-secondary underline" href={`/sign-in?next=${encodeURIComponent(next)}`}>Sign in</Link></>}>
      {DevPicker && <div className="mb-6"><DevPicker next={`/sign-up?complete=1&next=${encodeURIComponent(next)}`} /></div>}
      {firebaseConfigured ? (
        <form onSubmit={createAccount} className="space-y-4" noValidate>
          <Field label="Email">{(p) => <Input {...p} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Field label="Password" hint="At least 8 characters" error={errors.password}>{(p) => <Input {...p} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
          {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
          <Button type="submit" className="w-full" loading={busy}>Create account</Button>
          <p className="text-xs text-muted">Browsing homes never needs an account. You only need one to save homes, track enquiries and manage viewings.</p>
        </form>
      ) : (
        !DEV_AUTH && <p className="text-muted">Registration is temporarily unavailable.</p>
      )}
    </AuthShell>
  );
}
