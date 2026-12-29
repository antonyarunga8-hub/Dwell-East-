'use client';

import { useState, type FormEvent } from 'react';
import { CAMPAIGN_OBJECTIVES, CAMPAIGN_TYPES, MARKETING_CHANNELS, type Campaign } from '@dwell-east/domain';
import { slugify } from '@dwell-east/utilities';
import { Button, Field, Input, Select, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { humanise } from '@/lib/site';
import { useRun } from '@/lib/use-run';

export function CampaignForm({ campaign: c, onDone }: { campaign?: Campaign; onDone: (c: Campaign) => void }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const [f, setF] = useState({ name: c?.name ?? '', code: c?.code ?? '', objective: c?.objective ?? 'LEAD_GENERATION', channels: (c?.channels ?? []) as string[], audience: c?.audience ?? '', budget: c ? String(c.budgetMinor / 100) : '0', startsOn: c?.startsOn ?? '', endsOn: c?.endsOn ?? '', landingPath: c?.landingPath ?? '/properties', type: c?.type ?? 'LEAD_GENERATION' });
  const [createLandingPage, setLanding] = useState(false);
  const [codeEdited, setCodeEdited] = useState(!!c);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  async function save(e: FormEvent) {
    e.preventDefault();
    let saved: Campaign | null = null;
    if (await run(async () => { saved = await api.request<Campaign>(c ? 'PUT' : 'POST', `/api/v1/marketing/campaigns${c ? `/${c.id}` : ''}`, { ...f, budget: Number(f.budget), createLandingPage }); }, 'Campaign saved')) onDone(saved!);
  }
  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Name" error={errors.name}>{(p) => <Input {...p} value={f.name} onChange={(e) => setF((x) => ({ ...x, name: e.target.value, code: codeEdited ? x.code : slugify(e.target.value).slice(0, 60) }))} />}</Field>
      <Field label="Tracking code" hint={c ? 'Cannot change: links may already use it' : 'Goes into every link. It cannot change later.'} error={errors.code}>{(p) => <Input {...p} value={f.code} disabled={!!c} onChange={(e) => { setCodeEdited(true); set('code')(e); }} />}</Field>
      <Field label="Type of campaign">{(p) => <Select {...p} value={f.type} onChange={set('type')}>{CAMPAIGN_TYPES.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}</Select>}</Field>
      <Field label="Goal">{(p) => <Select {...p} value={f.objective} onChange={set('objective')}>{CAMPAIGN_OBJECTIVES.map((o) => <option key={o} value={o}>{humanise(o)}</option>)}</Select>}</Field>
      <Field label="Budget (KES)" error={errors.budget}>{(p) => <Input {...p} type="number" min={0} value={f.budget} onChange={set('budget')} />}</Field>
      <Field label="Starts" error={errors.startsOn}>{(p) => <Input {...p} type="date" value={f.startsOn} onChange={set('startsOn')} />}</Field>
      <Field label="Ends" error={errors.endsOn}>{(p) => <Input {...p} type="date" value={f.endsOn} onChange={set('endsOn')} />}</Field>
      {!c && <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" className="mt-1" checked={createLandingPage} onChange={(e) => setLanding(e.target.checked)} /> Make a new landing page for this campaign. We’ll add an empty draft for you to write in Pages and articles, and point the campaign’s links at it.</label>}
      <div className="sm:col-span-2"><Field label="Page people land on" hint="A page on this site, e.g. /properties/for-rent or a landing page you published" error={errors.landingPath}>{(p) => <Input {...p} value={f.landingPath} onChange={set('landingPath')} />}</Field></div>
      <div className="sm:col-span-2"><Field label="Who is it for?" error={errors.audience}>{(p) => <Textarea {...p} rows={2} value={f.audience} onChange={set('audience')} />}</Field></div>
      <fieldset className="sm:col-span-2"><legend className="field-label">Channels</legend><div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">{MARKETING_CHANNELS.map((ch) => <label key={ch} className="flex items-center gap-2"><input type="checkbox" checked={f.channels.includes(ch)} onChange={(e) => setF({ ...f, channels: e.target.checked ? [...f.channels, ch] : f.channels.filter((x) => x !== ch) })} /> {channelLabel(ch)}</label>)}</div>{errors.channels && <p className="mt-1.5 text-sm text-danger">{errors.channels}</p>}</fieldset>
      <div className="text-right sm:col-span-2"><Button type="submit" loading={busy}>Save campaign</Button></div>
    </form>
  );
}
export const typeLabel = (t: string) => ({ SEO_CONTENT: 'SEO content', ORGANIC_SOCIAL: 'Organic social' })[t] ?? humanise(t);
export const channelLabel = (c: string) => ({ TIKTOK: 'TikTok', LINKEDIN: 'LinkedIn', YOUTUBE: 'YouTube', WHATSAPP: 'WhatsApp', GOOGLE_ADS: 'Google Ads', SEO: 'Search (SEO)' })[c] ?? humanise(c);
