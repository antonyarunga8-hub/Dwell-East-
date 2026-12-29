'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { SavedSearchBody } from '@dwell-east/validation';
import { Button, Field, Input, Modal, useToast } from '@/components/ui';
import { errorMessage, useSession } from '@/lib/session';

/** Save the current filters and hear about new homes. Signed-out visitors are sent to sign in and brought back. */
export function SaveSearch({ query, suggestedName }: { query: Record<string, string>; suggestedName: string }) {
  const { api, status } = useSession();
  const toast = useToast();
  const path = usePathname();
  const params = useSearchParams().toString();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(suggestedName);
  const [alerts, setAlerts] = useState(true);
  const [busy, setBusy] = useState(false);

  if (status !== 'signed-in') {
    return <Link href={`/sign-in?next=${encodeURIComponent(params ? `${path}?${params}` : path)}`} className="inline-flex h-9 items-center rounded-full border border-line px-4 text-sm font-semibold hover:border-secondary">Sign in to save this search</Link>;
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.me.saveSearch({ name, query: query as SavedSearchBody['query'], alertsEnabled: alerts });
      toast(alerts ? 'Search saved. We’ll tell you when new homes match.' : 'Search saved', 'success');
      setOpen(false);
    } catch (err) { toast(errorMessage(err), 'error'); } finally { setBusy(false); }
  }
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => { setName(suggestedName); setOpen(true); }}>Save this search</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Save this search">
        <form onSubmit={save} className="space-y-4">
          <Field label="Name">{(p) => <Input {...p} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />}</Field>
          <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={alerts} onChange={(e) => setAlerts(e.target.checked)} /> Tell me when new homes match (once a day at most)</label>
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" loading={busy} disabled={name.trim().length < 2}>Save search</Button></div>
        </form>
      </Modal>
    </>
  );
}
