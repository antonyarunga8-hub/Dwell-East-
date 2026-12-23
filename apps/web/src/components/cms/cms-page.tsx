import type { Metadata } from 'next';
import type { CmsDocumentType } from '@dwell-east/domain';
import { getCmsPublished } from '@/server/public-data';
import { CmsBlocks } from './blocks';

export async function cmsMetadata(type: CmsDocumentType, slug: string, path: string): Promise<Metadata | null> {
  const c = await getCmsPublished(type, slug);
  if (!c) return null;
  const { seo } = c.revision;
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: seo.canonicalPath ?? path },
    robots: seo.noindex ? { index: false, follow: true } : undefined,
    openGraph: { title: seo.title, description: seo.description, type: type === 'ARTICLE' ? 'article' : 'website' },
  };
}

export async function CmsPage({ type, slug, eyebrow }: { type: CmsDocumentType; slug: string; eyebrow?: string }) {
  const c = await getCmsPublished(type, slug);
  if (!c) return null;
  return (
    <article className="container-page pt-12">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 className="mt-2 max-w-4xl text-4xl font-extrabold md:text-5xl">{c.revision.title}</h1>
      {c.revision.excerpt && <p className="mt-4 max-w-3xl text-xl text-muted">{c.revision.excerpt}</p>}
      <div className="mt-10"><CmsBlocks blocks={c.revision.blocks} /></div>
    </article>
  );
}
