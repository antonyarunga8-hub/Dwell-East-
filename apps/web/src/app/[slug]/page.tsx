import { notFound, permanentRedirect, redirect } from 'next/navigation';
import { CmsPage, cmsMetadata } from '@/components/cms/cms-page';
import { getCmsRootType, getRedirect } from '@/server/public-data';

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 3600;

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const type = await getCmsRootType(slug);
  return (type && (await cmsMetadata(type, slug, `/${slug}`))) ?? { robots: { index: false } };
}

/** CMS pages, landing pages and FAQs at the root (/about, /kilimani-offer …). Unknown slugs fall back to CMS-managed redirects, then 404. */
export default async function CmsRootPage({ params }: Props) {
  const { slug } = await params;
  const type = await getCmsRootType(slug);
  const page = type && (await CmsPage({ type, slug }));
  if (page) return page;
  const r = await getRedirect(`/${slug}`);
  if (r) (r.permanent ? permanentRedirect : redirect)(r.toPath);
  notFound();
}
