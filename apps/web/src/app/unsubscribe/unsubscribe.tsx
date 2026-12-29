'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';

export function Unsubscribe({ token }: { token: string }) {
  const { api } = useSession();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setState('busy'); setError(null);
    try { await api.request('POST', '/api/v1/marketing/unsubscribe', undefined, { token }); setState('done'); }
    catch (e) { setError(errorMessage(e)); setState('idle'); }
  }
  if (state === 'done') return <div className="card p-8" role="status"><h1 className="text-3xl font-extrabold">You’re unsubscribed</h1><p className="mt-3 text-muted">We won’t send you marketing emails again. You’ll still get messages about your own enquiries and viewings.</p></div>;
  return (
    <div className="card p-8">
      <h1 className="text-3xl font-extrabold">Stop marketing emails?</h1>
      <p className="mt-3 text-muted">You’ll still get messages about your own enquiries, viewings and payments.</p>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-4"><Button loading={state === 'busy'} onClick={go}>Unsubscribe</Button><Link href="/account/settings" className="underline">Manage all my notifications</Link></div>
    </div>
  );
}
