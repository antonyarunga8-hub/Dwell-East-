'use client';

import { useState } from 'react';
import type { AutomationExecution, Notification } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, EmptyState, Select } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { fmtDateTime, humanise } from '@/lib/site';

const TONE = { QUEUED: 'orange', SUBMITTED: 'mint', DELIVERED: 'green', READ: 'green', FAILED: 'red', SKIPPED: 'neutral' } as const;

export default function NotificationsMonitor() {
  const { api } = useSession();
  const [status, setStatus] = useState('');
  const state = useApi(() => api.request<{ notifications: Notification[]; failedExecutions: AutomationExecution[] }>('GET', '/api/v1/admin/notifications', undefined, { status: status || undefined }), [api, status]);
  return (
    <>
      <PageHeader title="Notifications & automation" subtitle="SUBMITTED means the provider accepted the message; only provider webhooks mark it DELIVERED or READ. SKIPPED shows why a channel was not used." actions={
        <Select aria-label="Filter by status" className="w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option>{Object.keys(TONE).map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</Select>
      } />
      <DataState state={state}>
        {({ notifications, failedExecutions }) => (
          <>
            {failedExecutions.length > 0 && (
              <section className="card mb-6 border-warning p-5">
                <h2 className="font-bold">Automation actions pending retry or failed ({failedExecutions.length})</h2>
                <ul className="mt-2 space-y-1 text-sm">{failedExecutions.map((x) => <li key={x.id}><Badge tone={x.status === 'FAILED' ? 'red' : 'orange'}>{x.status}</Badge> {x.ruleId} · attempts {x.attempts}{x.lastError ? ` · ${x.lastError}` : ''}</li>)}</ul>
              </section>
            )}
            {notifications.length === 0 ? <EmptyState title="No notifications" body="Nothing to show for this filter." /> : (
              <div role="region" aria-label="Notifications table" tabIndex={0} className="card overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line text-muted"><tr><th className="p-3">Created</th><th className="p-3">Channel</th><th className="p-3">Template</th><th className="p-3">Recipient</th><th className="p-3">Status</th><th className="p-3">Reason</th></tr></thead>
                  <tbody>
                    {notifications.map((n) => (
                      <tr key={n.id} className="border-b border-line/60 last:border-0">
                        <td className="p-3">{fmtDateTime(n.createdAt)}</td><td className="p-3">{n.channel}</td><td className="p-3">{n.template}</td>
                        <td className="p-3 font-mono text-xs">{n.recipientUid}</td><td className="p-3"><Badge tone={TONE[n.status]}>{n.status}</Badge></td><td className="p-3 text-muted">{n.statusReason ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </DataState>
    </>
  );
}
