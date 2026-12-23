import type { Metadata } from 'next';
import Link from 'next/link';
import { getCmsList } from '@/server/public-data';
import { EmptyStateStatic } from '@/components/ui/static';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'Guides to renting and buying in Nairobi', description: 'Practical guides for renting and buying property in Nairobi.', alternates: { canonical: '/guides' } };

export default async function GuidesPage() {
  const items = await getCmsList('ARTICLE');
  return (
    <div className="container-page pt-12">
      <p className="eyebrow">Guides</p>
      <h1 className="mt-2 text-4xl font-extrabold md:text-5xl">Renting and buying, explained</h1>
      <div className="mt-10">
        {items.length === 0 ? (
          <EmptyStateStatic title="Guides coming soon" body="Our team is writing practical guides. Check back shortly." />
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {items.map(({ document: d, revision: r }) => (
              <Link key={d.id} href={`/guides/${d.slug}`} className="card p-6 transition hover:-translate-y-0.5 hover:border-secondary">
                <h2 className="text-xl font-bold">{r.title}</h2>
                {r.excerpt && <p className="mt-2 text-muted">{r.excerpt}</p>}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
