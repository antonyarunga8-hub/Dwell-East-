'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, useToast } from '@/components/ui';
import { useSession } from '@/lib/session';

const DEV = [
  ['dev-customer', 'Customer'], ['dev-agent', 'Agent'], ['dev-agency-admin', 'Agency admin'], ['dev-editor', 'Content editor'],
  ['dev-publisher', 'Content publisher'], ['dev-admin', 'Platform admin'], ['dev-super', 'Super admin'],
] as const;

/** LOCAL DEVELOPMENT ONLY (NEXT_PUBLIC_DEV_AUTH=true). Server refuses x-dev-user outside development/test. */
export function DevPicker({ next }: { next: string }) {
  const { setDevUser } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function seed() {
    setBusy(true);
    const r = await fetch('/api/dev/seed?listings=1', { method: 'POST' });
    setBusy(false);
    toast(r.ok ? 'Development fixtures loaded' : 'Seeding unavailable (needs memory store + DEV_AUTH_ENABLED)', r.ok ? 'success' : 'error');
  }
  return (
    <div className="rounded-2xl border-2 border-dashed border-warning/60 bg-accent-soft/40 p-5">
      <p className="text-sm font-bold uppercase tracking-wide text-accent-ink">Development sign-in</p>
      <p className="mt-1 text-sm text-muted">Firebase is not configured. Pick a test identity (fixtures, not real people).</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {DEV.map(([uid, label]) => (
          <button key={uid} className="rounded-xl border border-line bg-surface px-3 py-2 text-left text-sm font-semibold hover:border-secondary" onClick={() => { setDevUser(uid); router.push(next); }}>
            {label}
          </button>
        ))}
      </div>
      <Button variant="ghost" size="sm" className="mt-3" loading={busy} onClick={seed}>Load development fixtures</Button>
    </div>
  );
}
