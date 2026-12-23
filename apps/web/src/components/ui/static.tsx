import type { ReactNode } from 'react';

/** Server-safe empty state (no client JS). */
export function EmptyStateStatic({ title, body, action }: { title: string; body: ReactNode; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-16 text-center">
      <div className="mb-5 grid size-16 place-items-center rounded-full bg-mint" aria-hidden>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#164E45" strokeWidth="1.8"><path d="M3 11.5 12 4l9 7.5" /><path d="M5 10v10h14V10" /><path d="M10 20v-5h4v5" /></svg>
      </div>
      <h2 className="text-2xl font-bold">{title}</h2>
      <div className="mt-2 max-w-lg text-muted">{body}</div>
      {action && <div className="mt-7">{action}</div>}
    </div>
  );
}
