'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { SOURCING_CHANNELS, SOURCING_CONTACT_ROLES, SOURCING_STAGES, type SourcingOpportunity, type SourcingStage } from '@dwell-east/domain';
import type { OpportunityBody } from '@dwell-east/validation';
import { DataState, PageHeader } from '@/components/layout/portal';
import { HomeFields, emptyHome, homeBody } from '@/components/property/home-fields';
import { Badge, Button, EmptyState, Field, Input, Modal, Select, Tabs, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDate, fmtMoneyMinor, humanise, SOURCING_STAGE_TONE } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

type Scope = 'mine' | 'unassigned' | 'all';

export default function SourcingPage() {
  const { api, can } = useSession();
  const manager = can('sourcing:read:any');
  const [scope, setScope] = useState<Scope>(manager ? 'all' : 'mine');
  const [stage, setStage] = useState<SourcingStage | ''>('');
  const [adding, setAdding] = useState(false);
  const state = useApi(() => api.request<SourcingOpportunity[]>('GET', '/api/v1/sourcing/opportunities', undefined, { scope, ...(stage ? { stage } : {}) }), [api, scope, stage]);
  const now = new Date().toISOString();
  return (
    <>
      <PageHeader title="Opportunities" subtitle="Homes we may list. Each one is checked and approved before it becomes a listing." actions={<Button onClick={() => setAdding(true)}>Add opportunity</Button>} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        {manager && <Tabs value={scope} onChange={setScope} items={[{ value: 'all', label: 'All' }, { value: 'unassigned', label: 'Unassigned' }, { value: 'mine', label: 'Mine' }]} />}
        <Select aria-label="Filter by stage" className="w-auto" value={stage} onChange={(e) => setStage(e.target.value as SourcingStage | '')}><option value="">All stages</option>{SOURCING_STAGES.map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</Select>
      </div>
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No opportunities here" body="Owners who use the “List your property” form appear here, along with any you add." />)}>
        {(d) => (
          <ul className="space-y-2">
            {d.map((o) => {
              const late = !!o.nextFollowUpAt && o.nextFollowUpAt < now;
              return (
                <li key={o.id}>
                  <Link href={`/sourcing/${o.id}`} className="card flex flex-wrap items-center justify-between gap-3 p-4 hover:border-secondary">
                    <div>
                      <p className="font-semibold">{[o.estate, o.unit].filter(Boolean).join(', ') || `${o.bedrooms} bed ${humanise(o.propertyType).toLowerCase()}`}, {o.locationLabel}</p>
                      <p className="text-sm text-muted">{o.contact.name} · {o.listingType === 'RENT' ? 'To rent' : 'For sale'}{o.askingPriceMinor ? ` · ${fmtMoneyMinor(o.askingPriceMinor)}` : ''} · {humanise(o.channel)}</p>
                      {o.nextFollowUpAt && <p className={late ? 'text-sm font-semibold text-danger' : 'text-sm text-muted'}>{late ? 'Follow-up overdue' : 'Follow up'} · {fmtDate(o.nextFollowUpAt)}</p>}
                    </div>
                    <span className="flex gap-2">
                      {!o.assigneeUid && <Badge tone="orange">Unassigned</Badge>}
                      {o.possibleDuplicates.length > 0 && !o.duplicateResolution && <Badge tone="red">Possible duplicate</Badge>}
                      <Badge tone={SOURCING_STAGE_TONE[o.stage]}>{humanise(o.stage)}</Badge>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </DataState>
      <Modal open={adding} onClose={() => setAdding(false)} title="Add an opportunity" wide><NewOpportunity onDone={() => { setAdding(false); void state.reload(); }} /></Modal>
    </>
  );
}

function NewOpportunity({ onDone }: { onDone: () => void }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const [home, setHome] = useState(emptyHome);
  const [f, setF] = useState({ channel: 'DIRECT_OWNER', name: '', phone: '', email: '', role: 'OWNER', consent: false, refName: '', refPhone: '', notes: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const referral = f.channel === 'AGENT_REFERRAL' || f.channel === 'PARTNER_REFERRAL';
  async function save(e: FormEvent) {
    e.preventDefault();
    const body: OpportunityBody = {
      ...homeBody(home), channel: f.channel as OpportunityBody['channel'], notes: f.notes || null,
      contact: { name: f.name, phone: f.phone || null, email: f.email || null, role: f.role as OpportunityBody['contact']['role'], consentToContact: f.consent },
      referrer: referral ? { name: f.refName, phone: f.refPhone || null } : null,
    };
    if (await run(() => api.request('POST', '/api/v1/sourcing/opportunities', body), 'Opportunity added')) onDone();
  }
  return (
    <form onSubmit={save} className="space-y-6" noValidate>
      <HomeFields value={home} onChange={setHome} errors={errors} staff />
      <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
        <Field label="Contact name" error={errors['contact.name']}>{(p) => <Input {...p} value={f.name} onChange={set('name')} />}</Field>
        <Field label="Their role">{(p) => <Select {...p} value={f.role} onChange={set('role')}>{SOURCING_CONTACT_ROLES.map((r) => <option key={r} value={r}>{humanise(r)}</option>)}</Select>}</Field>
        <Field label="Phone" hint="A phone number or an email is required" error={errors['contact.phone']}>{(p) => <Input {...p} inputMode="tel" value={f.phone} onChange={set('phone')} />}</Field>
        <Field label="Email" error={errors['contact.email']}>{(p) => <Input {...p} type="email" value={f.email} onChange={set('email')} />}</Field>
        <Field label="How we found it">{(p) => <Select {...p} value={f.channel} onChange={set('channel')}>{SOURCING_CHANNELS.filter((c) => c !== 'OWNER_WEBSITE').map((c) => <option key={c} value={c}>{humanise(c)}</option>)}</Select>}</Field>
        {referral && <><Field label="Referred by" error={errors['referrer.name'] ?? errors.referrer}>{(p) => <Input {...p} value={f.refName} onChange={set('refName')} />}</Field><Field label="Referrer’s phone (optional)" error={errors['referrer.phone']}>{(p) => <Input {...p} value={f.refPhone} onChange={set('refPhone')} />}</Field></>}
        <div className="sm:col-span-2"><Field label="Notes (optional)">{(p) => <Textarea {...p} rows={2} value={f.notes} onChange={set('notes')} />}</Field></div>
      </div>
      <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} /> The contact agreed to be contacted by us</label>
      <div className="text-right"><Button type="submit" loading={busy}>Add opportunity</Button></div>
    </form>
  );
}
