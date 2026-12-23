'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { AMENITIES, AMENITY_LABELS, FURNISHING, LISTING_TYPES, PROPERTY_TYPES, PROPERTY_TYPE_LABELS, REFERENCE_LOCATIONS } from '@dwell-east/domain';
import type { MediaAsset, Property, PropertyMedia } from '@dwell-east/domain';
import { Button, cx, Field, Input, Select, Textarea, useToast } from '@/components/ui';
import { errorMessage, fieldErrorsOf, useSession } from '@/lib/session';
import { humanise } from '@/lib/site';

type Form = {
  title: string; description: string; listingType: 'RENT' | 'SALE'; propertyType: string; price: string; currency: 'KES' | 'USD';
  bedrooms: string; bathrooms: string; sizeSqm: string; furnishing: string; amenities: string[]; locationId: string; estate: string;
  addressLine: string; lat: string; lng: string; availableFrom: string;
};

const neighbourhoods = REFERENCE_LOCATIONS.filter((l) => l.level === 'NEIGHBOURHOOD').sort((a, b) => a.name.localeCompare(b.name));

function fromProperty(p?: Property): Form {
  return {
    title: p?.title ?? '', description: p?.description ?? '', listingType: p?.listingType ?? 'RENT', propertyType: p?.propertyType ?? 'APARTMENT',
    price: p ? String(p.priceMinor / 100) : '', currency: p?.currency ?? 'KES', bedrooms: String(p?.bedrooms ?? 1), bathrooms: String(p?.bathrooms ?? 1),
    sizeSqm: p?.sizeSqm ? String(p.sizeSqm) : '', furnishing: p?.furnishing ?? 'UNFURNISHED', amenities: p?.amenities ?? [], locationId: p?.locationId ?? '',
    estate: p?.estate ?? '', addressLine: p?.addressLine ?? '', lat: p?.geo ? String(p.geo.lat) : '', lng: p?.geo ? String(p.geo.lng) : '',
    availableFrom: p?.availableFrom?.slice(0, 10) ?? '',
  };
}

/**
 * Create / edit a listing. Validation runs on the server (shared zod schema); material edits to a live listing send it
 * back to review — the server decides, not this form.
 */
export function ListingForm({ property }: { property?: Property }) {
  const { api } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState<Form>(fromProperty(property));
  const [media, setMedia] = useState<PropertyMedia[]>(property?.media ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [upload, setUpload] = useState({ alt: '', rights: false, busy: false });
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function addPhoto() {
    const file = fileRef.current?.files?.[0];
    if (!file) return toast('Choose a photo first', 'error');
    const fd = new FormData();
    fd.set('file', file);
    fd.set('alt', upload.alt);
    fd.set('purpose', 'property');
    fd.set('rightsAttested', String(upload.rights));
    setUpload((u) => ({ ...u, busy: true }));
    try {
      const asset = await api.request<MediaAsset>('POST', '/api/v1/media/uploads', fd);
      setMedia((m) => [...m, { id: asset.id, url: asset.url, storagePath: asset.storagePath, width: asset.width ?? 0, height: asset.height ?? 0, alt: asset.alt, order: m.length, rightsAttested: true }]);
      setUpload({ alt: '', rights: false, busy: false });
      if (fileRef.current) fileRef.current.value = '';
    } catch (e) {
      toast(errorMessage(e), 'error');
      setUpload((u) => ({ ...u, busy: false }));
    }
  }
  const move = (i: number, d: -1 | 1) => setMedia((m) => {
    const n = [...m];
    const j = i + d;
    if (j < 0 || j >= n.length) return m;
    [n[i], n[j]] = [n[j]!, n[i]!];
    return n.map((x, k) => ({ ...x, order: k }));
  });

  async function save(e: FormEvent, submitForReview = false) {
    e.preventDefault();
    setBusy(true); setErrors({});
    const body = {
      title: f.title, description: f.description, listingType: f.listingType, propertyType: f.propertyType, price: Number(f.price), currency: f.currency,
      pricePeriod: f.listingType === 'RENT' ? 'MONTH' : 'TOTAL', bedrooms: Number(f.bedrooms), bathrooms: Number(f.bathrooms), sizeSqm: f.sizeSqm ? Number(f.sizeSqm) : null,
      furnishing: f.furnishing, amenities: f.amenities, locationId: f.locationId, estate: f.estate || null, addressLine: f.addressLine || null,
      geo: f.lat && f.lng ? { lat: Number(f.lat), lng: Number(f.lng) } : null, media: media.map((m, i) => ({ ...m, order: i })), availableFrom: f.availableFrom || null,
    };
    try {
      const saved = property ? await api.request<Property>('PATCH', `/api/v1/properties/${property.id}`, body) : await api.request<Property>('POST', '/api/v1/properties', body);
      if (submitForReview && (saved.status === 'DRAFT' || saved.status === 'REJECTED')) {
        if (saved.status === 'REJECTED') await api.request('POST', `/api/v1/properties/${saved.id}/status`, { to: 'DRAFT' });
        await api.request('POST', `/api/v1/properties/${saved.id}/status`, { to: 'PENDING_REVIEW' });
        toast('Submitted for review', 'success');
      } else toast(saved.status === 'PENDING_REVIEW' && property?.status === 'AVAILABLE' ? 'Saved — changes are back in review before going live' : 'Saved', 'success');
      router.push(`/agent/listings/${saved.id}`);
      router.refresh();
    } catch (err) {
      setErrors(fieldErrorsOf(err)); toast(errorMessage(err), 'error');
    } finally { setBusy(false); }
  }

  return (
    <form onSubmit={(e) => save(e)} className="space-y-8" noValidate>
      <section className="card grid gap-4 p-6 md:grid-cols-2">
        <h2 className="text-xl font-bold md:col-span-2">Basics</h2>
        <div className="md:col-span-2"><Field label="Title" hint="10–120 characters, e.g. “Bright 2-bed apartment with balcony”" error={errors.title}>{(p) => <Input {...p} value={f.title} onChange={set('title')} />}</Field></div>
        <Field label="Listing type" error={errors.listingType}>{(p) => <Select {...p} value={f.listingType} onChange={set('listingType')}>{LISTING_TYPES.map((t) => <option key={t} value={t}>{t === 'RENT' ? 'For rent' : 'For sale'}</option>)}</Select>}</Field>
        <Field label="Property type" error={errors.propertyType}>{(p) => <Select {...p} value={f.propertyType} onChange={set('propertyType')}>{PROPERTY_TYPES.map((t) => <option key={t} value={t}>{PROPERTY_TYPE_LABELS[t]}</option>)}</Select>}</Field>
        <Field label={f.listingType === 'RENT' ? 'Monthly rent' : 'Sale price'} error={errors.price ?? errors.pricePeriod}>{(p) => <Input {...p} type="number" min={1} inputMode="numeric" value={f.price} onChange={set('price')} />}</Field>
        <Field label="Currency">{(p) => <Select {...p} value={f.currency} onChange={set('currency')}><option value="KES">KES</option><option value="USD">USD</option></Select>}</Field>
        <Field label="Bedrooms" error={errors.bedrooms}>{(p) => <Input {...p} type="number" min={0} value={f.bedrooms} onChange={set('bedrooms')} />}</Field>
        <Field label="Bathrooms" error={errors.bathrooms}>{(p) => <Input {...p} type="number" min={0} value={f.bathrooms} onChange={set('bathrooms')} />}</Field>
        <Field label="Size (m², optional)" error={errors.sizeSqm}>{(p) => <Input {...p} type="number" min={1} value={f.sizeSqm} onChange={set('sizeSqm')} />}</Field>
        <Field label="Furnishing">{(p) => <Select {...p} value={f.furnishing} onChange={set('furnishing')}>{FURNISHING.map((t) => <option key={t} value={t}>{humanise(t)}</option>)}</Select>}</Field>
        <Field label="Available from (optional)" error={errors.availableFrom}>{(p) => <Input {...p} type="date" value={f.availableFrom} onChange={set('availableFrom')} />}</Field>
        <div className="md:col-span-2"><Field label="Description" hint="At least 80 characters. Describe the home honestly — layout, light, finishes, security, access." error={errors.description}>{(p) => <Textarea {...p} rows={7} value={f.description} onChange={set('description')} />}</Field></div>
      </section>

      <section className="card grid gap-4 p-6 md:grid-cols-2">
        <h2 className="text-xl font-bold md:col-span-2">Location</h2>
        <Field label="Neighbourhood" error={errors.locationId}>{(p) => <Select {...p} value={f.locationId} onChange={set('locationId')}><option value="">Choose…</option>{neighbourhoods.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select>}</Field>
        <Field label="Estate / building (optional)" error={errors.estate}>{(p) => <Input {...p} value={f.estate} onChange={set('estate')} />}</Field>
        <div className="md:col-span-2"><Field label="Street address (optional, shown publicly)" error={errors.addressLine}>{(p) => <Input {...p} value={f.addressLine} onChange={set('addressLine')} />}</Field></div>
        <Field label="Latitude (optional)" error={errors.geo}>{(p) => <Input {...p} inputMode="decimal" value={f.lat} onChange={set('lat')} />}</Field>
        <Field label="Longitude (optional)">{(p) => <Input {...p} inputMode="decimal" value={f.lng} onChange={set('lng')} />}</Field>
      </section>

      <section className="card p-6">
        <h2 className="text-xl font-bold">Amenities</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {AMENITIES.map((a) => {
            const on = f.amenities.includes(a);
            return <button type="button" key={a} aria-pressed={on} onClick={() => setF((x) => ({ ...x, amenities: on ? x.amenities.filter((y) => y !== a) : [...x.amenities, a] }))} className={cx('rounded-full border px-3.5 py-1.5 text-sm font-medium transition', on ? 'border-primary bg-primary text-on-primary' : 'border-line hover:border-secondary')}>{AMENITY_LABELS[a]}</button>;
          })}
        </div>
      </section>

      <section className="card p-6">
        <h2 className="text-xl font-bold">Photos</h2>
        <p className="mt-1 text-sm text-muted">Real photos of this property only. At least 3 photos are needed before the listing can go live. The first photo is the cover.</p>
        {errors.media && <p className="mt-2 text-sm text-danger">{errors.media}</p>}
        <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {media.map((m, i) => (
            <li key={m.id} className="overflow-hidden rounded-xl border border-line">
              <div className="relative aspect-[4/3] bg-line"><Image src={m.url} alt={m.alt} fill sizes="200px" className="object-cover" unoptimized /></div>
              <div className="flex items-center justify-between gap-1 p-2 text-xs">
                <span className="truncate">{i === 0 ? 'Cover' : `#${i + 1}`}</span>
                <span className="flex gap-1">
                  <button type="button" aria-label="Move earlier" onClick={() => move(i, -1)} className="rounded px-1.5 hover:bg-line">←</button>
                  <button type="button" aria-label="Move later" onClick={() => move(i, 1)} className="rounded px-1.5 hover:bg-line">→</button>
                  <button type="button" aria-label="Remove photo" onClick={() => setMedia((x) => x.filter((y) => y.id !== m.id))} className="rounded px-1.5 text-danger hover:bg-line">✕</button>
                </span>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-5 grid gap-3 rounded-2xl bg-bg p-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <Field label="Photo (JPEG, PNG or WebP, max 10 MB)">{(p) => <input {...p} ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm" />}</Field>
          <Field label="Describe the photo">{(p) => <Input {...p} placeholder="e.g. Living room with balcony view" value={upload.alt} onChange={(e) => setUpload({ ...upload, alt: e.target.value })} />}</Field>
          <Button type="button" variant="secondary" loading={upload.busy} disabled={!upload.rights || upload.alt.trim().length < 3} onClick={addPhoto}>Upload</Button>
          <label className="flex items-start gap-2 text-sm md:col-span-3"><input type="checkbox" className="mt-1" checked={upload.rights} onChange={(e) => setUpload({ ...upload, rights: e.target.checked })} /> I confirm this is a genuine photo of this property and I have the right to publish it (no AI-generated or stock imagery).</label>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="secondary" loading={busy}>Save draft</Button>
        {(!property || property.status === 'DRAFT' || property.status === 'REJECTED') && <Button type="button" loading={busy} onClick={(e) => save(e as unknown as FormEvent, true)}>Save & submit for review</Button>}
        {property && !['DRAFT', 'REJECTED'].includes(property.status) && <p className="self-center text-sm text-muted">Changes to price, description, location or photos of a live listing go back to review.</p>}
      </div>
    </form>
  );
}
