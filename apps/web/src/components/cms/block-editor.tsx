'use client';

import type { CmsBlock } from '@dwell-east/domain';
import { Button, Field, Input, Select, Textarea } from '@/components/ui';

type FieldKind = 'text' | 'textarea' | 'markdown' | 'link' | 'optionalLink' | 'ids' | 'select' | 'faqItems' | 'galleryItems';
type FieldDef = { key: string; label: string; kind: FieldKind; hint?: string; options?: string[]; optional?: boolean };

/** Descriptor per block type. Values are validated again on the server with the shared zod schema. */
export const BLOCK_DEFS: Record<CmsBlock['type'], { label: string; fields: FieldDef[]; empty: () => CmsBlock }> = {
  hero: { label: 'Hero', fields: [{ key: 'heading', label: 'Heading', kind: 'text' }, { key: 'subheading', label: 'Subheading', kind: 'textarea', optional: true }, { key: 'imageAssetId', label: 'Image asset ID', kind: 'text', optional: true, hint: 'From Media library' }, { key: 'cta', label: 'Button', kind: 'optionalLink' }], empty: () => ({ type: 'hero', heading: '' }) },
  richText: { label: 'Text', fields: [{ key: 'markdown', label: 'Text (markdown: ## headings, **bold**, *italic*, lists, [links](/path))', kind: 'markdown' }], empty: () => ({ type: 'richText', markdown: '' }) },
  image: { label: 'Image', fields: [{ key: 'assetId', label: 'Image asset ID', kind: 'text' }, { key: 'alt', label: 'Alt text', kind: 'text' }, { key: 'caption', label: 'Caption', kind: 'text', optional: true }], empty: () => ({ type: 'image', assetId: '', alt: '' }) },
  gallery: { label: 'Gallery', fields: [{ key: 'items', label: 'Images', kind: 'galleryItems' }], empty: () => ({ type: 'gallery', items: [{ assetId: '', alt: '' }] }) },
  video: { label: 'Video', fields: [{ key: 'provider', label: 'Provider', kind: 'select', options: ['youtube', 'vimeo'] }, { key: 'videoId', label: 'Video ID', kind: 'text', hint: 'The ID only, not the full URL' }, { key: 'title', label: 'Title', kind: 'text' }], empty: () => ({ type: 'video', provider: 'youtube', videoId: '', title: '' }) },
  propertyCollection: { label: 'Property collection', fields: [{ key: 'heading', label: 'Heading', kind: 'text' }, { key: 'propertyIds', label: 'Property IDs', kind: 'ids', hint: 'Real listings only — comma separated IDs (shown only while available)' }], empty: () => ({ type: 'propertyCollection', heading: '', propertyIds: [] }) },
  neighbourhoodHighlights: { label: 'Neighbourhood highlights', fields: [{ key: 'heading', label: 'Heading', kind: 'text' }, { key: 'locationIds', label: 'Location IDs', kind: 'ids', hint: 'e.g. loc_kilimani, loc_westlands' }], empty: () => ({ type: 'neighbourhoodHighlights', heading: '', locationIds: [] }) },
  featuredAgents: { label: 'Featured agents', fields: [{ key: 'heading', label: 'Heading', kind: 'text' }, { key: 'agentIds', label: 'Agent IDs', kind: 'ids' }], empty: () => ({ type: 'featuredAgents', heading: '', agentIds: [] }) },
  articleList: { label: 'Article list', fields: [{ key: 'heading', label: 'Heading', kind: 'text' }, { key: 'articleIds', label: 'Article document IDs', kind: 'ids' }], empty: () => ({ type: 'articleList', heading: '', articleIds: [] }) },
  testimonial: { label: 'Testimonial', fields: [{ key: 'quote', label: 'Quote', kind: 'textarea' }, { key: 'attribution', label: 'Attribution', kind: 'text' }, { key: 'consentReference', label: 'Consent reference', kind: 'text', hint: 'Required: where the person’s written consent is recorded. Genuine testimonials only.' }], empty: () => ({ type: 'testimonial', quote: '', attribution: '', consentReference: '' }) },
  callToAction: { label: 'Call to action', fields: [{ key: 'heading', label: 'Heading', kind: 'text' }, { key: 'body', label: 'Body', kind: 'textarea', optional: true }, { key: 'cta', label: 'Button', kind: 'link' }], empty: () => ({ type: 'callToAction', heading: '', cta: { label: '', href: '/' } }) },
  faq: { label: 'FAQ', fields: [{ key: 'items', label: 'Questions', kind: 'faqItems' }], empty: () => ({ type: 'faq', items: [{ question: '', answer: '' }] }) },
  banner: { label: 'Banner', fields: [{ key: 'message', label: 'Message', kind: 'text' }, { key: 'tone', label: 'Tone', kind: 'select', options: ['info', 'promo', 'warning'] }, { key: 'cta', label: 'Button', kind: 'optionalLink' }], empty: () => ({ type: 'banner', message: '', tone: 'info' }) },
};

type AnyBlock = Record<string, unknown> & { type: CmsBlock['type'] };

function LinkFields({ value, onChange, optional }: { value: { label: string; href: string } | undefined; onChange: (v: { label: string; href: string } | undefined) => void; optional?: boolean }) {
  const v = value ?? { label: '', href: '' };
  const set = (k: 'label' | 'href', s: string) => {
    const n = { ...v, [k]: s };
    onChange(optional && !n.label && !n.href ? undefined : n);
  };
  return (
    <div className="grid gap-2 md:grid-cols-2">
      <Input aria-label="Button label" placeholder="Label" value={v.label} onChange={(e) => set('label', e.target.value)} />
      <Input aria-label="Button link" placeholder="/properties or https://…" value={v.href} onChange={(e) => set('href', e.target.value)} />
    </div>
  );
}

export function BlockEditor({ block, onChange }: { block: CmsBlock; onChange: (b: CmsBlock) => void }) {
  const b = block as unknown as AnyBlock;
  const def = BLOCK_DEFS[b.type];
  const set = (k: string, v: unknown) => {
    const n: AnyBlock = { ...b };
    if (v === '' || v === undefined) delete n[k];
    else n[k] = v;
    onChange(n as unknown as CmsBlock);
  };
  return (
    <div className="space-y-3">
      {def.fields.map((f) => {
        const val = b[f.key];
        switch (f.kind) {
          case 'text': return <Field key={f.key} label={f.label} hint={f.hint}>{(p) => <Input {...p} value={(val as string) ?? ''} onChange={(e) => set(f.key, f.optional ? e.target.value || undefined : e.target.value)} />}</Field>;
          case 'textarea': return <Field key={f.key} label={f.label} hint={f.hint}>{(p) => <Textarea {...p} rows={3} value={(val as string) ?? ''} onChange={(e) => set(f.key, f.optional ? e.target.value || undefined : e.target.value)} />}</Field>;
          case 'markdown': return <Field key={f.key} label={f.label}>{(p) => <Textarea {...p} rows={10} className="font-mono text-sm" value={(val as string) ?? ''} onChange={(e) => set(f.key, e.target.value)} />}</Field>;
          case 'select': return <Field key={f.key} label={f.label}>{(p) => <Select {...p} value={(val as string) ?? f.options![0]} onChange={(e) => set(f.key, e.target.value)}>{f.options!.map((o) => <option key={o} value={o}>{o}</option>)}</Select>}</Field>;
          case 'ids': return <Field key={f.key} label={f.label} hint={f.hint}>{(p) => <Input {...p} value={((val as string[]) ?? []).join(', ')} onChange={(e) => set(f.key, e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} />}</Field>;
          case 'link':
          case 'optionalLink': return <div key={f.key}><p className="mb-1.5 text-sm font-semibold">{f.label}{f.kind === 'optionalLink' && ' (optional)'}</p><LinkFields value={val as { label: string; href: string } | undefined} optional={f.kind === 'optionalLink'} onChange={(v) => set(f.key, v)} /></div>;
          case 'faqItems': {
            const items = (val as { question: string; answer: string }[]) ?? [];
            return (
              <div key={f.key} className="space-y-3">
                {items.map((it, i) => (
                  <div key={i} className="space-y-2 rounded-xl border border-line p-3">
                    <Input aria-label={`Question ${i + 1}`} placeholder="Question" value={it.question} onChange={(e) => set(f.key, items.map((x, j) => (j === i ? { ...x, question: e.target.value } : x)))} />
                    <Textarea aria-label={`Answer ${i + 1}`} rows={3} placeholder="Answer" value={it.answer} onChange={(e) => set(f.key, items.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)))} />
                    <Button type="button" size="sm" variant="ghost" onClick={() => set(f.key, items.filter((_, j) => j !== i))}>Remove question</Button>
                  </div>
                ))}
                <Button type="button" size="sm" variant="secondary" onClick={() => set(f.key, [...items, { question: '', answer: '' }])}>Add question</Button>
              </div>
            );
          }
          case 'galleryItems': {
            const items = (val as { assetId: string; alt: string }[]) ?? [];
            return (
              <div key={f.key} className="space-y-2">
                {items.map((it, i) => (
                  <div key={i} className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                    <Input aria-label={`Image ${i + 1} asset ID`} placeholder="Asset ID" value={it.assetId} onChange={(e) => set(f.key, items.map((x, j) => (j === i ? { ...x, assetId: e.target.value } : x)))} />
                    <Input aria-label={`Image ${i + 1} alt text`} placeholder="Alt text" value={it.alt} onChange={(e) => set(f.key, items.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} />
                    <Button type="button" size="sm" variant="ghost" onClick={() => set(f.key, items.filter((_, j) => j !== i))}>Remove</Button>
                  </div>
                ))}
                <Button type="button" size="sm" variant="secondary" onClick={() => set(f.key, [...items, { assetId: '', alt: '' }])}>Add image</Button>
              </div>
            );
          }
        }
      })}
    </div>
  );
}
