'use client';

import { LISTING_TYPES, PROPERTY_TYPES, PROPERTY_TYPE_LABELS, REFERENCE_LOCATIONS } from '@dwell-east/domain';
import type { ListingType, PropertyType } from '@dwell-east/domain';
import { Field, Input, Select } from '@/components/ui';

export interface HomeForm { listingType: string; propertyType: string; locationId: string; estate: string; unit: string; bedrooms: string; bathrooms: string; askingPrice: string }
export const emptyHome: HomeForm = { listingType: 'RENT', propertyType: 'APARTMENT', locationId: '', estate: '', unit: '', bedrooms: '2', bathrooms: '1', askingPrice: '' };
export const homeBody = (f: HomeForm) => ({
  listingType: f.listingType as ListingType, propertyType: f.propertyType as PropertyType, locationId: f.locationId, estate: f.estate || null, unit: f.unit || null,
  bedrooms: Number(f.bedrooms), bathrooms: Number(f.bathrooms), askingPrice: f.askingPrice ? Number(f.askingPrice) : null,
});
const places = REFERENCE_LOCATIONS.filter((l) => l.level === 'NEIGHBOURHOOD').sort((a, b) => a.name.localeCompare(b.name));

/** The home's basic facts. Shared by the public owner form and the sourcing workspace. */
export function HomeFields({ value: f, onChange, errors, staff }: { value: HomeForm; onChange: (f: HomeForm) => void; errors: Record<string, string>; staff?: boolean }) {
  const set = (k: keyof HomeForm) => (e: { target: { value: string } }) => onChange({ ...f, [k]: e.target.value });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={staff ? 'Available for' : 'I want to'} error={errors.listingType}>{(p) => <Select {...p} value={f.listingType} onChange={set('listingType')}>{LISTING_TYPES.map((t) => <option key={t} value={t}>{t === 'RENT' ? (staff ? 'Rent' : 'Rent it out') : staff ? 'Sale' : 'Sell it'}</option>)}</Select>}</Field>
      <Field label="Property type" error={errors.propertyType}>{(p) => <Select {...p} value={f.propertyType} onChange={set('propertyType')}>{PROPERTY_TYPES.map((t) => <option key={t} value={t}>{PROPERTY_TYPE_LABELS[t]}</option>)}</Select>}</Field>
      <Field label="Neighbourhood" error={errors.locationId && 'Choose a neighbourhood'}>{(p) => <Select {...p} value={f.locationId} onChange={set('locationId')}><option value="">Choose…</option>{places.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select>}</Field>
      <Field label="Estate or building (optional)" error={errors.estate}>{(p) => <Input {...p} value={f.estate} onChange={set('estate')} />}</Field>
      <Field label="House or unit number (optional)" error={errors.unit}>{(p) => <Input {...p} value={f.unit} onChange={set('unit')} />}</Field>
      <Field label={f.listingType === 'RENT' ? 'Monthly rent in KES (optional)' : 'Asking price in KES (optional)'} error={errors.askingPrice}>{(p) => <Input {...p} type="number" min={1} inputMode="numeric" value={f.askingPrice} onChange={set('askingPrice')} />}</Field>
      <Field label="Bedrooms" error={errors.bedrooms}>{(p) => <Input {...p} type="number" min={0} max={30} value={f.bedrooms} onChange={set('bedrooms')} />}</Field>
      <Field label="Bathrooms" error={errors.bathrooms}>{(p) => <Input {...p} type="number" min={0} max={30} value={f.bathrooms} onChange={set('bathrooms')} />}</Field>
    </div>
  );
}
