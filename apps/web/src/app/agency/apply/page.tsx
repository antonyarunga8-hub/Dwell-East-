'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { AuthShell } from '@/components/auth/auth-shell';
import { Button, Field, Input, Textarea, useToast } from '@/components/ui';
import { errorMessage, fieldErrorsOf, useSession } from '@/lib/session';

function Apply() {
  const independent = useSearchParams().get('independent') === '1';
  const { status, api, refresh, me } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState({ name: '', description: '', email: '', phone: '', registrationNumber: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const next = `/agency/apply${independent ? '?independent=1' : ''}`;
  useEffect(() => { if (status === 'signed-out') router.replace(`/sign-in?next=${encodeURIComponent(next)}`); }, [status, router, next]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      if (independent) await api.request('POST', '/api/v1/agent/profile');
      else await api.request('POST', '/api/v1/agencies', { ...f, registrationNumber: f.registrationNumber || undefined });
      await refresh();
      toast('Application received. We will review it and email you.', 'success');
      router.push('/account');
    } catch (err) {
      setErrors(fieldErrorsOf(err)); toast(errorMessage(err), 'error');
    } finally { setBusy(false); }
  }

  if (me?.profile.agentId) return <AuthShell title="You already have an agent profile" subtitle="Open your workspace from the header." >{null}</AuthShell>;
  return (
    <AuthShell title={independent ? 'Apply as an independent agent' : 'Register your agency'} subtitle="Applications are reviewed by the Dwell East team before activation.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {!independent && (
          <>
            <Field label="Agency name" error={errors.name}>{(p) => <Input {...p} value={f.name} onChange={set('name')} />}</Field>
            <Field label="About the agency" hint="At least 20 characters" error={errors.description}>{(p) => <Textarea {...p} value={f.description} onChange={set('description')} />}</Field>
            <Field label="Business email" error={errors.email}>{(p) => <Input {...p} type="email" value={f.email} onChange={set('email')} />}</Field>
            <Field label="Business phone" error={errors.phone}>{(p) => <Input {...p} type="tel" value={f.phone} onChange={set('phone')} />}</Field>
            <Field label="Registration number (optional)" error={errors.registrationNumber}>{(p) => <Input {...p} value={f.registrationNumber} onChange={set('registrationNumber')} />}</Field>
          </>
        )}
        {independent && <p className="text-muted">We&apos;ll create your agent profile in a pending state. Once approved you can complete your profile, add listings and receive leads.</p>}
        <Button type="submit" className="w-full" loading={busy}>Submit application</Button>
      </form>
    </AuthShell>
  );
}
export default function Page() { return <Suspense><Apply /></Suspense>; }
