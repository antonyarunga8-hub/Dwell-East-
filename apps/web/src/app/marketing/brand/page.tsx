'use client';

import { useState, type FormEvent } from 'react';
import { ARTWORK_SIZES, ASSET_KINDS, REFERENCE_LOCATIONS, SOCIAL_PLATFORMS, type AssetRecord, type BrandProfile, type Campaign, type MediaAsset, type SocialPlatform } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { AssetPicker } from '@/components/marketing/asset-picker';
import { channelLabel } from '@/components/marketing/campaign-form';
import { Badge, Button, EmptyState, Field, Input, Modal, Select, Tabs, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDate, humanise } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

type Asset = MediaAsset & { record?: AssetRecord | null };
export default function BrandPage() {
  const [tab, setTab] = useState<'brand' | 'images'>('brand');
  return (
    <>
      <PageHeader title="Brand and images" subtitle="How we sound, how we look, and what we may use." actions={<Tabs value={tab} onChange={setTab} items={[{ value: 'brand', label: 'Brand' }, { value: 'images', label: 'Images' }]} />} />
      {tab === 'brand' ? <Brand /> : <Images />}
    </>
  );
}

const COLOURS = [['Primary green', '--color-primary'], ['Secondary green', '--color-secondary'], ['Mint', '--color-mint'], ['Accent', '--color-accent'], ['Background', '--color-bg'], ['Text', '--color-ink']] as const;
const Lines = ({ title, items }: { title: string; items: string[] }) => <section className="card p-5"><h2 className="font-bold">{title}</h2>{items.length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{items.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="mt-2 text-sm text-muted">Nothing here yet.</p>}</section>;

function Brand() {
  const { api, can } = useSession();
  const state = useApi(() => api.request<BrandProfile>('GET', '/api/v1/marketing/brand'), [api]);
  const [editing, setEditing] = useState(false);
  return (
    <DataState state={state}>{(b) => (
      <>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted"><p>{b.updatedAt ? `Version ${b.version}, changed ${fmtDate(b.updatedAt)}.` : 'Taken from the wording and look of the website.'} The AI assistant follows these rules too.</p>{can('marketing:approve') && <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>Edit</Button>}</div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="card p-5"><h2 className="font-bold">Voice</h2><p className="mt-2 text-sm">{b.voice}</p></section>
          <Lines title="What we say" items={b.messages} /><Lines title="Calls to action" items={b.ctas} /><Lines title="What we never say" items={b.avoid} /><Lines title="Rules for images" items={b.usageRules} /><Lines title="Hashtags" items={b.hashtags.map((h) => `#${h}`)} />
          <section className="card p-5"><h2 className="font-bold">Colours</h2><ul className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">{COLOURS.map(([n, v]) => <li key={v} className="flex items-center gap-2"><span aria-hidden className="size-8 shrink-0 rounded-full border border-line" style={{ background: `var(${v})` }} />{n}</li>)}</ul></section>
          <section className="card p-5"><h2 className="font-bold">Logo</h2><p className="mt-2 text-sm">{b.logoAssetIds.length ? `${b.logoAssetIds.length} approved logo ${b.logoAssetIds.length === 1 ? 'file' : 'files'} in the image library.` : 'No logo is approved in the image library yet. Add the official logo file under Images and have it approved before using it in a post.'}</p></section>
          <section className="card p-5 lg:col-span-2"><h2 className="font-bold">Artwork sizes</h2><p className="mt-1 text-sm text-muted">Platforms change these. Check the platform’s own guide before making a lot of artwork.</p><ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">{ARTWORK_SIZES.map((a) => <li key={a.platform + a.use} className="flex justify-between gap-3 border-b border-line/60 py-1"><span>{channelLabel(a.platform)}: {a.use.toLowerCase()}</span><span>{a.size}</span></li>)}</ul></section>
        </div>
        <Modal open={editing} onClose={() => setEditing(false)} title="Edit brand rules" wide>{editing && <BrandForm b={b} onDone={(x) => { state.setData(x); setEditing(false); }} />}</Modal>
      </>
    )}</DataState>
  );
}

const TEXTS = [['messages', 'What we say'], ['ctas', 'Calls to action'], ['avoid', 'What we never say'], ['usageRules', 'Rules for images'], ['hashtags', 'Hashtags, without #']] as const;
function BrandForm({ b, onDone }: { b: BrandProfile; onDone: (b: BrandProfile) => void }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const [voice, setVoice] = useState(b.voice);
  const [t, setT] = useState(() => Object.fromEntries(TEXTS.map(([k]) => [k, b[k].join('\n')])) as Record<(typeof TEXTS)[number][0], string>);
  const [logoAssetIds, setLogos] = useState(b.logoAssetIds);
  const split = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
  async function save(e: FormEvent) {
    e.preventDefault();
    let r: BrandProfile | null = null;
    if (await run(async () => { r = await api.request<BrandProfile>('PUT', '/api/v1/marketing/brand', { voice, logoAssetIds, ...Object.fromEntries(TEXTS.map(([k]) => [k, split(t[k])])) }); }, 'Brand rules saved')) onDone(r!);
  }
  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <Field label="Voice" error={errors.voice}>{(p) => <Textarea {...p} rows={3} value={voice} onChange={(e) => setVoice(e.target.value)} />}</Field>
      {TEXTS.map(([k, name]) => <Field key={k} label={name} hint="One per line" error={Object.entries(errors).find(([x]) => x.startsWith(k))?.[1]}>{(p) => <Textarea {...p} rows={4} value={t[k]} onChange={(e) => setT({ ...t, [k]: e.target.value })} />}</Field>)}
      <div><p className="text-sm text-muted">Logos must first be recorded and approved as a logo under Images.</p><AssetPicker value={logoAssetIds} onChange={setLogos} error={errors.logoAssetIds} /></div>
      <div className="text-right"><Button type="submit" loading={busy}>Save</Button></div>
    </form>
  );
}

function Images() {
  const { api, can } = useSession();
  const { run, busy } = useRun();
  const state = useApi(() => api.request<Asset[]>('GET', '/api/v1/marketing/assets'), [api]);
  const campaigns = useApi(() => api.request<Campaign[]>('GET', '/api/v1/marketing/campaigns'), [api]);
  const [edit, setEdit] = useState<Asset | null>(null);
  return (
    <>
      <details className="card mb-5 p-5"><summary className="cursor-pointer font-semibold">Upload images</summary><div className="mt-4"><AssetPicker value={[]} onChange={() => void state.reload()} /></div></details>
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No images yet" body="Upload one above, then record where it came from and what we may use it for." />)}>{(d) => (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{d.map((a) => { const r = a.record; return (
          <li key={a.id} className="card overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={a.url} alt={a.alt} className="aspect-[4/3] w-full bg-line/40 object-cover" />
            <div className="space-y-2 p-4 text-sm">
              <div className="flex flex-wrap gap-1.5">{!r ? <Badge tone="orange">No record</Badge> : r.approvedAt ? <Badge tone="green">Approved</Badge> : <Badge tone="orange">Needs approval</Badge>}{r?.aiGenerated && <Badge tone="orange">Made with AI</Badge>}{r && <Badge>{humanise(r.kind)}</Badge>}</div>
              <p>{a.alt}</p>
              {r ? <p className="text-muted">{r.source}. {r.usageRights}{r.usageEndsOn ? ` Use until ${fmtDate(r.usageEndsOn)}.` : ''} Version {r.version}.</p> : <p className="text-muted">Uploaded {fmtDate(a.createdAt)} with rights confirmed. Add where it came from.</p>}
              <div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => setEdit(a)}>{r ? 'Edit record' : 'Add record'}</Button>{r && !r.approvedAt && can('marketing:approve') && <Button size="sm" loading={busy} onClick={async () => { if (await run(() => api.request('POST', `/api/v1/marketing/assets/${a.id}/approve`), 'Image approved')) await state.reload(); }}>Approve</Button>}</div>
            </div>
          </li>); })}</ul>
      )}</DataState>
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Image record" wide>{edit && <AssetForm a={edit} campaigns={campaigns.data ?? []} onDone={() => { setEdit(null); void state.reload(); }} />}</Modal>
    </>
  );
}

function AssetForm({ a, campaigns, onDone }: { a: Asset; campaigns: Campaign[]; onDone: () => void }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const r = a.record;
  const [f, setF] = useState({ kind: r?.kind ?? 'OTHER', source: r?.source ?? '', usageRights: r?.usageRights ?? '', usageEndsOn: r?.usageEndsOn ?? '', aiGenerated: r?.aiGenerated ?? false, campaignId: r?.campaignId ?? '', platforms: r?.platforms ?? ([] as SocialPlatform[]), locationSlug: r?.locationSlug ?? '', madeOn: r?.madeOn ?? '', alt: a.alt });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function save(e: FormEvent) { e.preventDefault(); if (await run(() => api.request('PUT', `/api/v1/marketing/assets/${a.id}`, { ...f, usageEndsOn: f.usageEndsOn || null, campaignId: f.campaignId || null, locationSlug: f.locationSlug || null, madeOn: f.madeOn || null }), 'Record saved')) onDone(); }
  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="What it shows" error={errors.kind}>{(p) => <Select {...p} value={f.kind} onChange={set('kind')}>{ASSET_KINDS.map((k) => <option key={k} value={k}>{humanise(k)}</option>)}</Select>}</Field>
      <Field label="Who made it, or where it came from" error={errors.source}>{(p) => <Input {...p} value={f.source} onChange={set('source')} />}</Field>
      <div className="sm:col-span-2"><Field label="What we may use it for" error={errors.usageRights}>{(p) => <Input {...p} value={f.usageRights} onChange={set('usageRights')} />}</Field></div>
      <div className="sm:col-span-2"><Field label="Description for people who cannot see it" error={errors.alt}>{(p) => <Input {...p} value={f.alt} onChange={set('alt')} />}</Field></div>
      <Field label="Rights end on (optional)">{(p) => <Input {...p} type="date" value={f.usageEndsOn} onChange={set('usageEndsOn')} />}</Field>
      <Field label="Made on (optional)">{(p) => <Input {...p} type="date" value={f.madeOn} onChange={set('madeOn')} />}</Field>
      <Field label="Campaign (optional)">{(p) => <Select {...p} value={f.campaignId} onChange={set('campaignId')}><option value="">None</option>{campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
      <Field label="Neighbourhood (optional)">{(p) => <Select {...p} value={f.locationSlug} onChange={set('locationSlug')}><option value="">None</option>{REFERENCE_LOCATIONS.filter((l) => l.level === 'NEIGHBOURHOOD').map((l) => <option key={l.id} value={l.slug}>{l.name}</option>)}</Select>}</Field>
      <fieldset className="sm:col-span-2"><legend className="field-label">Made for</legend><div className="flex flex-wrap gap-3">{SOCIAL_PLATFORMS.map((s) => <label key={s} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.platforms.includes(s)} onChange={(e) => setF({ ...f, platforms: e.target.checked ? [...f.platforms, s] : f.platforms.filter((x) => x !== s) })} />{channelLabel(s)}</label>)}</div></fieldset>
      <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" className="mt-1" checked={f.aiGenerated} onChange={(e) => setF({ ...f, aiGenerated: e.target.checked })} /> This image was made with AI. It can never be used to show a property or a real place.</label>
      <div className="text-right sm:col-span-2"><Button type="submit" loading={busy}>Save record</Button></div>
    </form>
  );
}
