'use client';

import { useState, type FormEvent } from 'react';
import type { SupportReply } from '@dwell-east/domain';
import { Button, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDateTime } from '@/lib/site';
import { useRun } from '@/lib/use-run';

type Reply = Pick<SupportReply, 'id' | 'from' | 'body' | 'at'> & { emailStatus?: SupportReply['emailStatus'] };
const EMAIL = { SUBMITTED: 'also emailed', SKIPPED: 'not emailed: no email provider is configured', FAILED: 'email failed' } as const;

/** One support conversation. `staff` decides whose side the reader is on; the server decides what they may do. */
export function Conversation({ ticketId, replies, closed, staff, onSent }: { ticketId: string; replies: Reply[]; closed: boolean; staff?: boolean; onSent: () => Promise<void> }) {
  const { api } = useSession();
  const { run, busy } = useRun();
  const [body, setBody] = useState('');
  async function send(e: FormEvent) {
    e.preventDefault();
    if (await run(() => api.request('POST', `/api/v1/support/${ticketId}/replies`, { body }), 'Reply sent')) { setBody(''); await onSent(); }
  }
  return (
    <div className="space-y-3">
      {replies.length > 0 && <ul className="space-y-2" aria-label="Replies">{replies.map((r) => <li key={r.id} className={`rounded-xl p-3 text-sm ${r.from === 'STAFF' ? 'bg-mint/40' : 'bg-line/40'}`}><p className="whitespace-pre-wrap">{r.body}</p><p className="mt-1 text-xs text-muted">{r.from === 'STAFF' ? 'Dwell East' : staff ? 'Customer' : 'You'} · {fmtDateTime(r.at)}{staff && r.emailStatus ? ` · ${EMAIL[r.emailStatus]}` : ''}</p></li>)}</ul>}
      {closed ? <p className="text-sm text-muted">This request is closed.</p> : (
        <form onSubmit={send} className="space-y-2"><Textarea aria-label={staff ? 'Reply to the customer' : 'Your reply'} rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder={staff ? 'Reply to the customer' : 'Write a reply'} /><Button type="submit" size="sm" loading={busy} disabled={body.trim().length < 2}>Send reply</Button></form>
      )}
    </div>
  );
}
