'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { CmsBlock, CmsDocument, CmsRevision, CmsSeo } from '@dwell-east/domain';
import { BlockEditor, BLOCK_DEFS } from '@/components/cms/block-editor';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, Field, Input, Modal, Select, Textarea, useToast } from '@/components/ui';
import { errorMessage, fieldErrorsOf, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { CMS_TONE, fmtDateTime, humanise } from '@/lib/site';

type Draft = { title: string; excerpt: string; blocks: CmsBlock[]; seo: CmsSeo };

export default function CmsEditorPage() {
  const { id } = useParams<{ id: string }>();
  const { api, can } = useSession();
  const toast = useToast();
  const state = useApi(() => api.request<{ document: CmsDocument; revision: CmsRevision }>('GET', `/api/v1/cms/documents/${id}`), [api, id]);
  const revisions = useApi(() => api.request<CmsRevision[]>('GET', `/api/v1/cms/documents/${id}/revisions`), [api, id]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [addType, setAddType] = useState<CmsBlock['type']>('richText');
  const [dialog, setDialog] = useState<'REJECT' | 'SCHEDULE' | 'APPROVE' | null>(null);
  const [note, setNote] = useState('');
  const [when, setWhen] = useState('');
  const [compare, setCompare] = useState<CmsRevision | null>(null);

  useEffect(() => {
    const r = state.data?.revision;
    if (r) { setDraft({ title: r.title, excerpt: r.excerpt ?? '', blocks: r.blocks, seo: r.seo }); setDirty(false); }
  }, [state.data]);

  const update = (fn: (d: Draft) => Draft) => { setDraft((d) => (d ? fn(d) : d)); setDirty(true); };
  const moveBlock = (i: number, dir: -1 | 1) => update((d) => {
    const b = [...d.blocks]; const j = i + dir;
    if (j < 0 || j >= b.length) return d;
    [b[i], b[j]] = [b[j]!, b[i]!];
    return { ...d, blocks: b };
  });

  async function save() {
    if (!draft) return false;
    setBusy(true); setErrors({});
    try {
      await api.request('PUT', `/api/v1/cms/documents/${id}`, { title: draft.title, excerpt: draft.excerpt || undefined, blocks: draft.blocks, seo: { ...draft.seo, canonicalPath: draft.seo.canonicalPath || undefined } });
      toast('Draft saved as a new revision', 'success');
      await Promise.all([state.reload(), revisions.reload()]);
      return true;
    } catch (e) { setErrors(fieldErrorsOf(e)); toast(errorMessage(e), 'error'); return false; } finally { setBusy(false); }
  }
  async function workflow(body: Record<string, unknown>, ok: string) {
    setBusy(true);
    try { await api.request('POST', `/api/v1/cms/documents/${id}/workflow`, body); toast(ok, 'success'); setDialog(null); await Promise.all([state.reload(), revisions.reload()]); }
    catch (e) { toast(errorMessage(e), 'error'); } finally { setBusy(false); }
  }
  async function preview() {
    if (dirty && !(await save())) return;
    try { const r = await api.request<{ url: string }>('POST', `/api/v1/cms/documents/${id}/preview`); window.open(r.url, '_blank', 'noopener'); } catch (e) { toast(errorMessage(e), 'error'); }
  }

  return (
    <DataState state={state}>
      {({ document: doc, revision }) => {
        if (!draft) return null;
        const editable = doc.status === 'DRAFT' || doc.status === 'PUBLISHED' || doc.status === 'ARCHIVED';
        return (
          <>
            <PageHeader
              title={doc.title}
              subtitle={<><Link className="underline" href="/admin/cms">All content</Link> · {humanise(doc.type)} · /{doc.slug} · revision {revision.number}</>}
              actions={<Badge tone={CMS_TONE[doc.status]}>{humanise(doc.status)}{doc.status === 'SCHEDULED' && doc.scheduledFor ? ` · ${fmtDateTime(doc.scheduledFor)}` : ''}</Badge>}
            />
            {doc.reviewNote && <p className="mb-6 rounded-2xl bg-accent-soft p-4"><strong>Reviewer note:</strong> {doc.reviewNote}</p>}
            <div className="mb-6 flex flex-wrap gap-2">
              {editable && <Button loading={busy} disabled={!dirty} onClick={save}>Save draft</Button>}
              <Button variant="secondary" onClick={preview}>Preview</Button>
              {doc.status === 'DRAFT' && <Button variant="secondary" disabled={dirty} onClick={() => workflow({ action: 'SUBMIT_FOR_REVIEW' }, 'Submitted for review')}>Submit for review</Button>}
              {doc.status === 'IN_REVIEW' && can('cms:review') && <><Button onClick={() => { setNote(''); setDialog('APPROVE'); }}>Approve</Button><Button variant="ghost" onClick={() => { setNote(''); setDialog('REJECT'); }}>Return to author</Button></>}
              {(doc.status === 'APPROVED') && can('cms:publish') && <><Button onClick={() => workflow({ action: 'PUBLISH' }, 'Published — the public page has been refreshed')}>Publish now</Button><Button variant="secondary" onClick={() => { setWhen(''); setDialog('SCHEDULE'); }}>Schedule</Button></>}
              {doc.status === 'SCHEDULED' && can('cms:publish') && <Button onClick={() => workflow({ action: 'PUBLISH' }, 'Published')}>Publish now</Button>}
              {doc.status === 'PUBLISHED' && can('cms:publish') && <Button variant="ghost" onClick={() => workflow({ action: 'UNPUBLISH' }, 'Unpublished — removed from the public site')}>Unpublish</Button>}
              {doc.status === 'DRAFT' && can('cms:publish') && <Button variant="ghost" onClick={() => workflow({ action: 'ARCHIVE' }, 'Archived')}>Archive</Button>}
            </div>
            {!editable && <p className="mb-6 text-sm text-muted">This revision is locked while it is {humanise(doc.status).toLowerCase()}. Return it to draft to edit.</p>}
            {dirty && <p className="mb-4 text-sm font-semibold text-warning">Unsaved changes</p>}

            <fieldset disabled={!editable} className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
              <div className="space-y-4">
                <section className="card space-y-3 p-5">
                  <Field label="Title" error={errors.title}>{(p) => <Input {...p} value={draft.title} onChange={(e) => update((d) => ({ ...d, title: e.target.value }))} />}</Field>
                  <Field label="Summary (optional)" error={errors.excerpt}>{(p) => <Textarea {...p} rows={2} value={draft.excerpt} onChange={(e) => update((d) => ({ ...d, excerpt: e.target.value }))} />}</Field>
                </section>
                {draft.blocks.map((b, i) => (
                  <section key={i} className="card p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="font-bold">{BLOCK_DEFS[b.type].label}</h3>
                      <div className="flex gap-1">
                        <Button type="button" size="sm" variant="ghost" aria-label="Move block up" onClick={() => moveBlock(i, -1)}>↑</Button>
                        <Button type="button" size="sm" variant="ghost" aria-label="Move block down" onClick={() => moveBlock(i, 1)}>↓</Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => update((d) => ({ ...d, blocks: d.blocks.filter((_, j) => j !== i) }))}>Remove</Button>
                      </div>
                    </div>
                    <BlockEditor block={b} onChange={(nb) => update((d) => ({ ...d, blocks: d.blocks.map((x, j) => (j === i ? nb : x)) }))} />
                    {Object.entries(errors).filter(([k]) => k.startsWith(`blocks.${i}.`)).map(([k, v]) => <p key={k} className="mt-2 text-sm text-danger">{k.replace(`blocks.${i}.`, '')}: {v}</p>)}
                  </section>
                ))}
                <div className="flex gap-2">
                  <Select aria-label="Block type" className="w-60" value={addType} onChange={(e) => setAddType(e.target.value as CmsBlock['type'])}>{Object.entries(BLOCK_DEFS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
                  <Button type="button" variant="secondary" onClick={() => update((d) => ({ ...d, blocks: [...d.blocks, BLOCK_DEFS[addType].empty()] }))}>Add block</Button>
                </div>
              </div>
              <aside className="space-y-4">
                <section className="card space-y-3 p-5">
                  <h3 className="font-bold">SEO</h3>
                  <Field label="SEO title (10–70)" error={errors['seo.title']}>{(p) => <Input {...p} value={draft.seo.title} onChange={(e) => update((d) => ({ ...d, seo: { ...d.seo, title: e.target.value } }))} />}</Field>
                  <Field label="Meta description (50–170)" error={errors['seo.description']}>{(p) => <Textarea {...p} rows={3} value={draft.seo.description} onChange={(e) => update((d) => ({ ...d, seo: { ...d.seo, description: e.target.value } }))} />}</Field>
                  <Field label="Canonical path (optional)" error={errors['seo.canonicalPath']}>{(p) => <Input {...p} value={draft.seo.canonicalPath ?? ''} onChange={(e) => update((d) => ({ ...d, seo: { ...d.seo, canonicalPath: e.target.value } }))} />}</Field>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!draft.seo.noindex} onChange={(e) => update((d) => ({ ...d, seo: { ...d.seo, noindex: e.target.checked } }))} /> Hide from search engines</label>
                </section>
                <section className="card p-5">
                  <h3 className="font-bold">Revisions</h3>
                  <ul className="mt-3 space-y-2 text-sm">
                    {(revisions.data ?? []).map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-2">
                        <span>#{r.number} · {fmtDateTime(r.createdAt)}{r.id === doc.publishedRevisionId && <Badge tone="green" className="ml-1">Live</Badge>}{r.id === doc.draftRevisionId && <Badge className="ml-1">Draft</Badge>}</span>
                        <span className="flex gap-1">
                          <Button type="button" size="sm" variant="ghost" onClick={() => setCompare(r)}>Compare</Button>
                          {r.id !== doc.draftRevisionId && <Button type="button" size="sm" variant="ghost" onClick={() => workflow({ action: 'RESTORE_REVISION', revisionId: r.id }, `Revision ${r.number} restored as a new draft`)}>Restore</Button>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              </aside>
            </fieldset>

            <Modal open={!!dialog} onClose={() => setDialog(null)} title={dialog === 'REJECT' ? 'Return to author' : dialog === 'SCHEDULE' ? 'Schedule publication' : 'Approve content'}>
              {dialog === 'SCHEDULE' ? <Field label="Publish at">{(p) => <Input {...p} type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />}</Field> : <Field label={dialog === 'REJECT' ? 'What needs to change?' : 'Note (optional)'}>{(p) => <Textarea {...p} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>}
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setDialog(null)}>Cancel</Button>
                <Button loading={busy} disabled={dialog === 'REJECT' ? note.trim().length < 3 : dialog === 'SCHEDULE' ? !when : false} onClick={() => {
                  if (dialog === 'REJECT') return workflow({ action: 'REJECT', note }, 'Returned to author');
                  if (dialog === 'SCHEDULE') return workflow({ action: 'SCHEDULE', publishAt: new Date(when).toISOString() }, 'Scheduled');
                  return workflow({ action: 'APPROVE', note: note || undefined }, 'Approved');
                }}>Confirm</Button>
              </div>
            </Modal>
            <Modal open={!!compare} onClose={() => setCompare(null)} title={`Revision ${compare?.number} vs current draft`} wide>
              {compare && (
                <div className="grid gap-4 md:grid-cols-2">
                  {[['Revision ' + compare.number, compare], ['Current draft', revision]].map(([label, r]) => (
                    <div key={label as string}>
                      <p className="mb-2 font-semibold">{label as string}</p>
                      <pre className="max-h-[60vh] overflow-auto rounded-xl bg-bg p-3 text-xs">{JSON.stringify({ title: (r as CmsRevision).title, excerpt: (r as CmsRevision).excerpt, seo: (r as CmsRevision).seo, blocks: (r as CmsRevision).blocks }, null, 2)}</pre>
                    </div>
                  ))}
                </div>
              )}
            </Modal>
          </>
        );
      }}
    </DataState>
  );
}
