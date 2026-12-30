'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { NICHE_GROUPS, NICHE_IDS, NICHES, STATEMENT_LABELS, type CommentSubject, type ContentBrief, type NicheGroup, type NicheId, type StatementKind } from '@dwell-east/domain';
import { Badge, Button, Field, Select, Textarea } from '@/components/ui';
import { useSession } from '@/lib/session';
import { fmtDate, fmtDateTime } from '@/lib/site';
import { useApi } from '@/lib/use-api';
import { useRun } from '@/lib/use-run';

export const nicheName = (id: string) => NICHES[id as NicheId]?.name ?? 'Not classified';
/** Niches grouped the way the niche page shows them. */
export function NicheSelect({ value, onChange, none = 'None', ...rest }: { value: string; onChange: (v: string) => void; none?: string; id?: string; 'aria-label'?: string; className?: string; disabled?: boolean }) {
  return <Select {...rest} value={value} onChange={(e) => onChange(e.target.value)}><option value="">{none}</option>{(Object.keys(NICHE_GROUPS) as NicheGroup[]).map((g) => <optgroup key={g} label={NICHE_GROUPS[g]}>{NICHE_IDS.filter((n) => NICHES[n].group === g).map((n) => <option key={n} value={n}>{NICHES[n].name}</option>)}</optgroup>)}</Select>;
}

const KIND_TONE: Record<StatementKind, 'green' | 'mint' | 'orange' | 'neutral' | 'red'> = { VERIFIED_FACT: 'green', USER_PROVIDED: 'mint', AI_SUGGESTION: 'orange', HYPOTHESIS: 'neutral', MISSING: 'red' };
export const StatementBadge = ({ kind }: { kind: StatementKind }) => <Badge tone={KIND_TONE[kind]}>{STATEMENT_LABELS[kind]}</Badge>;

const Part = ({ name, children }: { name: string; children: ReactNode }) => <div><dt className="font-semibold">{name}</dt><dd className="whitespace-pre-wrap text-muted">{children}</dd></div>;
export function BriefView({ b }: { b: ContentBrief }) {
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {b.objective && <Part name="Objective">{b.objective}</Part>}
      {b.audience && <Part name="Audience">{b.audience}</Part>}
      {b.cta && <Part name="Call to action">{b.cta}</Part>}
      {b.hashtags.length > 0 && <Part name="Hashtags">{b.hashtags.map((h) => `#${h}`).join(' ')}</Part>}
      {b.visual && <Part name="Creative brief">{b.visual}</Part>}
      {b.altText && <Part name="Image description">{b.altText}</Part>}
      {b.script.length > 0 && <div className="sm:col-span-2"><Part name="Slides or script">{b.script.join('\n')}</Part></div>}
      {b.assetsNeeded.length > 0 && <Part name="Still to make">{b.assetsNeeded.join('\n')}</Part>}
      {b.measurement && <Part name="How we measure it">{b.measurement}</Part>}
      {!b.sources.length && <div className="sm:col-span-2"><Part name="Sources">None attached, so treat this as general guidance. If it states a market figure, a law or a tax rule, add a source before publishing.</Part></div>}
      {b.sources.length > 0 && <div className="sm:col-span-2"><dt className="font-semibold">Sources to read again before publishing</dt><dd><ul>{b.sources.map((s) => <li key={s.title}>{s.url ? <a className="text-secondary underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> : s.title} <span className="text-muted">(checked {fmtDate(s.checkedOn)})</span></li>)}</ul></dd></div>}
    </dl>
  );
}

type Comment = { id: string; body: string; by: string; at: string };
export function Comments({ kind, id }: { kind: CommentSubject; id: string }) {
  const { api } = useSession();
  const { run, busy, errors } = useRun();
  const [body, setBody] = useState('');
  const state = useApi(() => api.request<Comment[]>('GET', '/api/v1/marketing/comments', undefined, { subjectKind: kind, subjectId: id }), [api, kind, id]);
  async function send(e: FormEvent) {
    e.preventDefault();
    if (await run(async () => state.setData(await api.request<Comment[]>('POST', '/api/v1/marketing/comments', { subjectKind: kind, subjectId: id, body })), 'Comment added')) setBody('');
  }
  return (
    <div className="space-y-3 text-sm">
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
      {state.data && (state.data.length ? <ul className="space-y-2">{state.data.map((c) => <li key={c.id} className="rounded-xl bg-line/30 px-3 py-2"><p className="whitespace-pre-wrap break-words">{c.body}</p><p className="mt-1 text-xs text-muted">{c.by}, {fmtDateTime(c.at)}</p></li>)}</ul> : <p className="text-muted">No comments yet.</p>)}
      <form onSubmit={send}><Field label="Add a comment" error={errors.body}>{(p) => <Textarea {...p} rows={2} value={body} onChange={(e) => setBody(e.target.value)} />}</Field><div className="mt-2 text-right"><Button size="sm" type="submit" variant="secondary" loading={busy} disabled={!body.trim()}>Send</Button></div></form>
    </div>
  );
}
