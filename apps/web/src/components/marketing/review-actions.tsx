'use client';

import { useState } from 'react';
import { Button, Field, Modal, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';

export type Send = (body: Record<string, unknown>, ok: string) => Promise<boolean>;

/** Submit / approve / return buttons shared by campaigns, posts and emails. Nobody approves their own work. */
export function ReviewActions({ status, authorUid, send, busy }: { status: string; authorUid: string; send: Send; busy: boolean }) {
  const { can, me } = useSession();
  const [returning, setReturning] = useState(false);
  const [note, setNote] = useState('');
  if (status === 'DRAFT') return <Button size="sm" loading={busy} onClick={() => send({ action: 'SUBMIT' }, 'Sent for review')}>Send for review</Button>;
  if (status !== 'IN_REVIEW' && !(status === 'APPROVED' && can('marketing:approve'))) return null;
  if (!can('marketing:approve')) return <span className="text-sm text-muted">Waiting for a marketing manager</span>;
  const own = authorUid === me?.profile.uid && !can('settings:manage');
  return (
    <>
      {status === 'APPROVED' ? null : own ? <span className="text-sm text-muted">Another manager must approve your work</span> : <Button size="sm" loading={busy} onClick={() => send({ action: 'APPROVE' }, 'Approved')}>Approve</Button>}
      <Button size="sm" variant="ghost" onClick={() => { setNote(''); setReturning(true); }}>Return to draft</Button>
      <Modal open={returning} onClose={() => setReturning(false)} title="Return to draft">
        <Field label="What needs to change?">{(p) => <Textarea {...p} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        <div className="mt-5 text-right"><Button loading={busy} disabled={note.trim().length < 3} onClick={async () => { if (await send({ action: 'RETURN', note }, 'Returned to draft')) setReturning(false); }}>Return</Button></div>
      </Modal>
    </>
  );
}
