import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getContext } from '@/server/container';
import { getPreview } from '@/server/services/cms';
import { CmsBlocks } from '@/components/cms/blocks';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Preview', robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ r?: string; exp?: string; sig?: string }> };

/** Signed, expiring draft preview for editors/reviewers. Never cached, never indexed. */
export default async function CmsPreviewPage({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const ctx = await getContext();
  const p = await getPreview(ctx, { documentId: id, revisionId: sp.r ?? '', exp: Number(sp.exp), sig: sp.sig ?? '' });
  if (!p) notFound();
  return (
    <>
      <div className="sticky top-16 z-30 bg-accent px-4 py-2 text-center text-sm font-semibold text-[#202D2A]">Preview of revision {p.revision.number} — {p.document.status}. Not public.</div>
      <article className="container-page pt-12">
        <h1 className="max-w-4xl text-4xl font-extrabold md:text-5xl">{p.revision.title}</h1>
        {p.revision.excerpt && <p className="mt-4 max-w-3xl text-xl text-muted">{p.revision.excerpt}</p>}
        <div className="mt-10"><CmsBlocks blocks={p.revision.blocks} /></div>
      </article>
    </>
  );
}
