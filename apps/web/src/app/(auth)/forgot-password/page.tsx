'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { AuthShell } from '@/components/auth/auth-shell';
import { Button, Field, Input } from '@/components/ui';
import { authErrorMessage, sendReset } from '@/lib/auth-actions';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await sendReset(email);
      setSent(true);
    } catch (err) {
      // Do not reveal whether the account exists.
      if ((err as { code?: string }).code === 'auth/user-not-found') setSent(true);
      else setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthShell title="Reset your password" subtitle="We'll email you a secure reset link.">
      {sent ? (
        <p role="status" className="rounded-xl bg-mint/60 p-4">If an account exists for <strong>{email}</strong>, a reset link is on its way. <Link href="/sign-in" className="font-semibold underline">Back to sign in</Link></p>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Email">{(p) => <Input {...p} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <Button type="submit" className="w-full" loading={busy}>Send reset link</Button>
        </form>
      )}
    </AuthShell>
  );
}
