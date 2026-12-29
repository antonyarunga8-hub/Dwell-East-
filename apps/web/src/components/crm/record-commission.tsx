'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button, Field, Input } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useRun } from '@/lib/use-run';

export function RecordCommission({ leadId }: { leadId: string }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const [f, setF] = useState({ value: '', rate: '', referral: '' });
  const [done, setDone] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (await run(() => api.request('POST', '/api/v1/crm/commissions', { leadId, dealValue: Number(f.value), ratePercent: Number(f.rate), referralFee: Number(f.referral || 0) }), 'Commission recorded')) setDone(true);
  }
  return (
    <section className="card p-5">
      <h2 className="text-lg font-bold">Commission</h2>
      {done ? <p className="mt-2 text-sm" role="status">Recorded. Another manager approves it in <Link className="underline" href="/agent/performance">Performance</Link>.</p> : (
        <form onSubmit={save} className="mt-3 space-y-3" noValidate>
          <Field label="Deal value (KES)" error={errors.dealValue}>{(p) => <Input {...p} type="number" min={1} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} />}</Field>
          <Field label="Commission (%)" error={errors.ratePercent}>{(p) => <Input {...p} type="number" min={0} max={100} step="any" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} />}</Field>
          <Field label="Referral fee in KES (optional)" error={errors.referralFee}>{(p) => <Input {...p} type="number" min={0} value={f.referral} onChange={(e) => setF({ ...f, referral: e.target.value })} />}</Field>
          <Button type="submit" size="sm" loading={busy} disabled={!(Number(f.value) > 0) || f.rate === ''}>Record commission</Button>
        </form>
      )}
    </section>
  );
}
