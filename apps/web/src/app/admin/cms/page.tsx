'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { CMS_DOCUMENT_TYPES, type CmsDocument, type CmsRedirect } from '@dwell-east/domain';
import { DataState, PageHeader } from '@/components/layout/portal';
import { Badge, Button, EmptyState, Field, Input, Modal, Select, Tabs, useToast } from '@/components/ui';
import { errorMessage, fieldErrorsOf, useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';
import { CMS_TONE, fmtDate, humanise } from '@/lib/site';


function Redirects() {
  const { api } = useSession();
  const toast = useToast();
  const state = useApi(() => api.request<CmsRedirect[]>('GET', '/api/v1/cms/redirects'), [api]);
  const [f, setF] = useState({ fromPath: '', toPath: '', permanent: true });
  const [errors, setErrors] = useState<Record<string, string>>({});
  async function add(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    try { await api.request('POST', '/api/v1/cms/redirects', f); setF({ fromPath: '', toPath: '', permanent: true }); await state.reload(); toast('Redirect saved', 'success'); }
    catch (err) { setErrors(fieldErrorsOf(err)); toast(errorMessage(err), 'error'); }
  }
  async function remove(id: string) {
    try { await api.request('DELETE', `/api/v1/cms/redirects/${encodeURIComponent(id)}`); await state.reload(); } catch (err) { toast(errorMessage(err), 'error'); }
  }
  return (
    <>
      <form onSubmit={add} className="card mb-6 grid gap-3 p-5 md:grid-cols-[1fr_1fr_auto_auto] md:items-end">
        <Field label="From path" error={errors.fromPath}>{(p) => <Input {...p} placeholder="/old-page" value={f.fromPath} onChange={(e) => setF({ ...f, fromPath: e.target.value })} />}</Field>
        <Field label="To" error={errors.toPath}>{(p) => <Input {...p} placeholder="/new-page" value={f.toPath} onChange={(e) => setF({ ...f, toPath: e.target.value })} />}</Field>
        <label className="flex items-center gap-2 pb-3 text-sm"><input type="checkbox" checked={f.permanent} onChange={(e) => setF({ ...f, permanent: e.target.checked })} /> Permanent (308)</label>
        <Button type="submit">Add</Button>
      </form>
      <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No redirects" body="Add one when a page moves." />)}>
        {(d) => <ul className="space-y-2">{d.map((r) => <li key={r.id} className="card flex items-center justify-between gap-3 p-3 text-sm"><span className="font-mono">{r.fromPath} → {r.toPath}</span><span className="flex items-center gap-2"><Badge>{r.permanent ? '308' : '307'}</Badge><Button size="sm" variant="ghost" onClick={() => remove(r.id)}>Delete</Button></span></li>)}</ul>}
      </DataState>
    </>
  );
}

export default function CmsListPage() {
  const { api, can } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<'content' | 'redirects'>('content');
  const [filter, setFilter] = useState('');
  const state = useApi(() => api.request<CmsDocument[]>('GET', '/api/v1/cms/documents'), [api]);
  const [creating, setCreating] = useState(false);
  const [f, setF] = useState({ type: 'PAGE', slug: '', title: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  async function create(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    try { const d = await api.request<CmsDocument>('POST', '/api/v1/cms/documents', f); router.push(`/admin/cms/${d.id}`); }
    catch (err) { setErrors(fieldErrorsOf(err)); toast(errorMessage(err), 'error'); }
  }
  return (
    <>
      <PageHeader title="Content" subtitle="Draft → review → approve → publish. Every save is a new revision." actions={<>
        {can('cms:redirects') && <Tabs value={tab} onChange={setTab} items={[{ value: 'content', label: 'Content' }, { value: 'redirects', label: 'Redirects' }]} />}
        {can('ai:use') && <Link className="self-center text-sm font-semibold text-secondary underline" href="/marketing/assistant?task=SEO_BRIEF">Plan an article with AI</Link>}
        <Button onClick={() => setCreating(true)}>New content</Button>
      </>} />
      {tab === 'redirects' ? <Redirects /> : (
        <>
          <Select aria-label="Filter by type" className="mb-4 w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">All types</option>{CMS_DOCUMENT_TYPES.map((t) => <option key={t} value={t}>{humanise(t)}</option>)}</Select>
          <DataState state={state} empty={(d) => (d.length ? null : <EmptyState title="No content yet" body="Create pages, guides and neighbourhood content here." />)}>
            {(d) => (
              <div role="region" aria-label="Content table" tabIndex={0} className="card overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line text-muted"><tr><th className="p-3">Title</th><th className="p-3">Type</th><th className="p-3">Status</th><th className="p-3">Live</th><th className="p-3">Updated</th></tr></thead>
                  <tbody>
                    {d.filter((x) => !filter || x.type === filter).map((x) => (
                      <tr key={x.id} className="border-b border-line/60 last:border-0 hover:bg-bg">
                        <td className="p-3"><Link className="font-semibold hover:underline" href={`/admin/cms/${x.id}`}>{x.title}</Link><p className="font-mono text-xs text-muted">/{x.slug}</p></td>
                        <td className="p-3">{humanise(x.type)}</td>
                        <td className="p-3"><Badge tone={CMS_TONE[x.status]}>{humanise(x.status)}</Badge></td>
                        <td className="p-3">{x.publishedRevisionId ? 'Yes' : 'No'}</td>
                        <td className="p-3 text-muted">{fmtDate(x.updatedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DataState>
        </>
      )}
      <Modal open={creating} onClose={() => setCreating(false)} title="New content">
        <form onSubmit={create} className="space-y-3">
          <Field label="Type">{(p) => <Select {...p} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{CMS_DOCUMENT_TYPES.map((t) => <option key={t} value={t}>{humanise(t)}</option>)}</Select>}</Field>
          <Field label="Title" error={errors.title}>{(p) => <Input {...p} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />}</Field>
          <Field label="URL slug" hint="Lowercase words with hyphens; neighbourhood guides should use the neighbourhood slug (e.g. kilimani)" error={errors.slug}>{(p) => <Input {...p} value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} />}</Field>
          <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="ghost" onClick={() => setCreating(false)}>Cancel</Button><Button type="submit">Create draft</Button></div>
        </form>
      </Modal>
    </>
  );
}
