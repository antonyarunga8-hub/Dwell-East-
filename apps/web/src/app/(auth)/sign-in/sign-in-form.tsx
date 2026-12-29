'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { AuthShell } from '@/components/auth/auth-shell';
import dynamic from 'next/dynamic';
import { Button, Field, Input } from '@/components/ui';
import { DEV_AUTH, useSession } from '@/lib/session';
import { firebaseConfigured } from '@/lib/firebase-client';
import { authErrorMessage, signInWithEmail, signInWithGoogle } from '@/lib/auth-actions';

/** The condition is fixed at build time, so no page of a real build loads the picker. */
const DevPicker = process.env.NEXT_PUBLIC_DEV_AUTH === 'true' ? dynamic(() => import('@/components/auth/dev-picker').then((m) => m.DevPicker)) : null;

export function safeNext(n: string | null): string {
  return n && n.startsWith('/') && !n.startsWith('//') ? n : '/account';
}

export function SignInForm() {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const { status } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === 'signed-in') router.replace(next);
    if (status === 'needs-registration') router.replace(`/sign-up?complete=1&next=${encodeURIComponent(next)}`);
  }, [status, next, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle={<>New here? <Link className="font-semibold text-secondary underline" href={`/sign-up?next=${encodeURIComponent(next)}`}>Create an account</Link></>}>
      {DevPicker && <div className="mb-6"><DevPicker next={next} /></div>}
      {firebaseConfigured ? (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Email">{(p) => <Input {...p} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Field label="Password">{(p) => <Input {...p} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
          {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
          <Button type="submit" className="w-full" loading={busy}>Sign in</Button>
          <Button type="button" variant="secondary" className="w-full" onClick={() => signInWithGoogle().catch((err) => setError(authErrorMessage(err)))}>Continue with Google</Button>
          <p className="text-center text-sm"><Link href="/forgot-password" className="text-secondary underline">Forgot your password?</Link></p>
        </form>
      ) : (
        !DEV_AUTH && <p className="text-muted">Sign-in is temporarily unavailable. Please try again later.</p>
      )}
    </AuthShell>
  );
}
