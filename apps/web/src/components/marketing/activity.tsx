'use client';

import { fmtDateTime, humanise } from '@/lib/site';

export interface Activity { id: string; at: string; action: string; kind: string; name: string | null; by: string }
const what = (action: string) => humanise(action.replace(/^[a-z_]+\./, '').toUpperCase());
export function ActivityList({ rows }: { rows: Activity[] }) {
  if (!rows.length) return <p className="mt-2 text-sm text-muted">No marketing activity yet. Every change your team makes is recorded here.</p>;
  return <ul className="mt-2 divide-y divide-line text-sm">{rows.map((r) => <li key={r.id} className="flex flex-wrap justify-between gap-x-4 py-2"><span><span className="font-semibold">{r.name ?? humanise(r.kind.toUpperCase())}</span>: {what(r.action).toLowerCase()}</span><span className="text-muted">{r.by} · {fmtDateTime(r.at)}</span></li>)}</ul>;
}
