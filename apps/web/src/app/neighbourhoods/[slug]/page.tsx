import { notFound } from 'next/navigation';
import Link from 'next/link';
import { CmsPage, cmsMetadata } from '@/components/cms/cms-page';

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 3600;
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return (await cmsMetadata('NEIGHBOURHOOD_GUIDE', slug, `/neighbourhoods/${slug}`)) ?? { robots: { index: false } };
}
export default async function NeighbourhoodGuide({ params }: Props) {
  const { slug } = await params;
  const page = await CmsPage({ type: 'NEIGHBOURHOOD_GUIDE', slug, eyebrow: 'Neighbourhood guide' });
  if (!page) notFound();
  return (
    <>
      {page}
      <div className="container-page mt-10"><Link href={`/properties/${slug}`} className="inline-flex rounded-full bg-primary px-6 py-3 font-semibold text-on-primary">See homes in this area</Link></div>
    </>
  );
}
