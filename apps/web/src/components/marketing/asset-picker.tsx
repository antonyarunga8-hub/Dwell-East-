'use client';

import { useRef, useState } from 'react';
import type { MediaAsset } from '@dwell-east/domain';
import { Button, cx, Field, Input } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

/** Choose images from the media library, or add one. */
export function AssetPicker({ value, onChange, error, max = 4 }: { value: string[]; onChange: (ids: string[]) => void; error?: string; max?: number }) {
  const { api } = useSession();
  const media = useApi(() => api.request<MediaAsset[]>('GET', '/api/v1/media/uploads'), [api]);
  const { run, busy, errors } = useRun();
  const file = useRef<HTMLInputElement>(null);
  const [alt, setAlt] = useState('');
  const [rights, setRights] = useState(false);
  async function add() {
    const f = file.current?.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.set('file', f); fd.set('alt', alt); fd.set('purpose', 'cms'); fd.set('rightsAttested', String(rights));
    let made: MediaAsset | null = null;
    if (!(await run(async () => { made = await api.request<MediaAsset>('POST', '/api/v1/media/uploads', fd); }, 'Image added'))) return;
    onChange([...value, made!.id].slice(-max));
    setAlt(''); setRights(false);
    if (file.current) file.current.value = '';
    await media.reload();
  }
  const images = (media.data ?? []).filter((m) => m.storagePath.startsWith('cms-media/') || value.includes(m.id));
  return (
    <fieldset className="min-w-0">
      <legend className="field-label">Images (up to {max})</legend>
      {images.length > 0 && <ul className="mb-3 flex gap-2 overflow-x-auto p-1">{images.slice(0, 40).map((m) => { const on = value.includes(m.id); return <li key={m.id} className="shrink-0"><button type="button" aria-pressed={on} aria-label={m.alt} disabled={!on && value.length >= max} onClick={() => onChange(on ? value.filter((x) => x !== m.id) : [...value, m.id])} className={cx('block rounded-xl border-2 p-0.5 disabled:opacity-40', on ? 'border-primary' : 'border-transparent')}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={m.url} alt="" className="size-20 rounded-lg object-cover" /></button></li>; })}</ul>}
      {error && <p className="mb-2 text-sm text-danger">{error}</p>}
      <details><summary className="cursor-pointer text-sm font-semibold text-secondary">Add an image</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="File" hint="JPEG, PNG or WebP" error={errors.file}>{(p) => <input {...p} ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm" />}</Field>
          <Field label="Describe the image" error={errors.alt}>{(p) => <Input {...p} value={alt} onChange={(e) => setAlt(e.target.value)} />}</Field>
          <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" className="mt-1" checked={rights} onChange={(e) => setRights(e.target.checked)} /> We have the right to use this image, and it shows what it says it shows.</label>
          <div className="sm:col-span-2"><Button type="button" size="sm" variant="secondary" loading={busy} disabled={!rights || alt.trim().length < 3} onClick={add}>Add image</Button></div>
        </div>
      </details>
    </fieldset>
  );
}
