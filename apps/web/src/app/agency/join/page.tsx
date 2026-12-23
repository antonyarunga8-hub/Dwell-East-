'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AuthShell } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';

function Join() {
  const invite = useSearchParams().get('invite') ?? '';
  const { status, api, refresh } = useSession();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const next = `/agency/join?invite=${encodeURIComponent(invite)}`;
    if (status === 'signed-out') router.replace(`/sign-up?next=${encodeURIComponent(next)}`);
    if (status === 'needs-registration') router.replace(`/sign-up?complete=1&next=${encodeURIComponent(next)}`);
  }, [status, router, invite]);
  async function accept() {
    setBusy(true); setError(null);
    try {
      await api.request('POST', '/api/v1/agencies/join', { invite });
      await refresh();
      router.push('/agent');
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <AuthShell title="Join your agency" subtitle="Accept the invitation to start receiving leads and managing listings.">
      {!invite ? <p className="text-danger">This invitation link is incomplete.</p> : (
        <>
          {error && <p role="alert" className="mb-4 text-sm text-danger">{error}</p>}
          <Button className="w-full" loading={busy} disabled={status !== 'signed-in'} onClick={accept}>Accept invitation</Button>
          <p className="mt-3 text-xs text-muted">The invitation must match the email you signed in with.</p>
        </>
      )}
    </AuthShell>
  );
}
export default function Page() { return <Suspense><Join /></Suspense>; }
