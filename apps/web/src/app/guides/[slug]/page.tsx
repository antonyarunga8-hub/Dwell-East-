import { notFound } from 'next/navigation';
import { CmsPage, cmsMetadata } from '@/components/cms/cms-page';

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 3600;
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return (await cmsMetadata('ARTICLE', slug, `/guides/${slug}`)) ?? { robots: { index: false } };
}
export default async function GuidePage({ params }: Props) {
  const page = await CmsPage({ type: 'ARTICLE', slug: (await params).slug, eyebrow: 'Guide' });
  if (!page) notFound();
  return page;
}
