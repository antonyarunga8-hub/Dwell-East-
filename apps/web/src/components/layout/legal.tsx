import type { ReactNode } from 'react';

export function LegalPage({ title, version, children }: { title: string; version: string; children: ReactNode }) {
  return (
    <article className="container-page max-w-3xl pt-12">
      <p className="eyebrow">Legal</p>
      <h1 className="mt-2 text-4xl font-extrabold">{title}</h1>
      <div role="note" className="mt-6 rounded-2xl border-2 border-dashed border-warning/60 bg-accent-soft/40 p-4 text-sm">
        <strong>Draft — pending legal review.</strong> This document (version {version}) has been prepared as a working draft
        with the Kenya Data Protection Act, 2019 in mind. It has not been reviewed by an advocate or the Office of the Data Protection
        Commissioner and must be finalised before public launch. Sections marked [CLIENT TO CONFIRM] need business decisions.
      </div>
      <div className="prose-de mt-8">{children}</div>
    </article>
  );
}
