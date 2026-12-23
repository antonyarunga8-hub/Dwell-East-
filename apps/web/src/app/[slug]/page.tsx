import { notFound, permanentRedirect, redirect } from 'next/navigation';
import { CmsPage, cmsMetadata } from '@/components/cms/cms-page';
import { getRedirect } from '@/server/public-data';

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 3600;

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return (await cmsMetadata('PAGE', slug, `/${slug}`)) ?? { robots: { index: false } };
}

/** CMS pages at the root (/about, /faq …). Unknown slugs fall back to CMS-managed redirects, then 404. */
export default async function CmsRootPage({ params }: Props) {
  const { slug } = await params;
  const page = await CmsPage({ type: 'PAGE', slug });
  if (page) return page;
  const r = await getRedirect(`/${slug}`);
  if (r) (r.permanent ? permanentRedirect : redirect)(r.toPath);
  notFound();
}
