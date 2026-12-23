import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getAgentPage } from '@/server/public-data';
import { PropertyGrid } from '@/components/property/property-card';
import { EmptyStateStatic } from '@/components/ui/static';

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await getAgentPage((await params).slug);
  if (!d) return { robots: { index: false } };
  return {
    title: `${d.agent.displayName} — property agent`,
    description: `Homes listed by ${d.agent.displayName} on Dwell East.`,
    alternates: { canonical: `/agents/${d.agent.slug}` },
    robots: d.listings.length ? undefined : { index: false, follow: true },
  };
}

export default async function AgentPage({ params }: Props) {
  const d = await getAgentPage((await params).slug);
  if (!d) notFound();
  const { agent, listings } = d;
  return (
    <div className="container-page pt-12">
      <div className="flex flex-col gap-6 md:flex-row md:items-center">
        <div className="grid size-24 place-items-center rounded-full bg-mint font-heading text-4xl font-extrabold text-primary" aria-hidden>{agent.displayName.slice(0, 1)}</div>
        <div>
          <p className="eyebrow">{agent.verification === 'VERIFIED' ? 'Verified agent' : 'Agent'}</p>
          <h1 className="mt-1 text-4xl font-extrabold">{agent.displayName}</h1>
          {agent.bio && <p className="mt-3 max-w-2xl text-muted">{agent.bio}</p>}
        </div>
      </div>
      <h2 className="mb-6 mt-14 text-2xl font-bold">Current listings</h2>
      {listings.length ? <PropertyGrid items={listings} /> : <EmptyStateStatic title="No homes listed right now" body="This agent has no available listings at the moment." />}
    </div>
  );
}
