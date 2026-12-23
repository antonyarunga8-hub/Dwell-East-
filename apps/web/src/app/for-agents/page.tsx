import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'For agents and agencies', description: 'List properties, manage leads and book viewings with the Dwell East agent workspace.', alternates: { canonical: '/for-agents' } };

const FEATURES = [
  ['Leads that arrive organised', 'Every enquiry becomes a CRM lead with its property, source and full history. Duplicates from the same person are merged, not repeated.'],
  ['Viewings without double booking', 'Customers pick from your open slots; confirmed viewings land in your calendar with reminders for both sides.'],
  ['A pipeline you can trust', 'Move leads from first contact to negotiation and conversion, with follow-up tasks created for you after each viewing.'],
  ['Team management for agencies', 'Invite agents, route leads by rules you choose, and see real team activity — your data stays private to your agency.'],
];

export default function ForAgentsPage() {
  return (
    <div>
      <section className="container-page grid gap-10 pt-14 md:grid-cols-[1.2fr_1fr] md:items-end">
        <div>
          <p className="eyebrow">For agents & agencies</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] md:text-6xl">Spend your day with clients, not spreadsheets.</h1>
        </div>
        <p className="text-lg text-muted">Dwell East gives Nairobi agents a listing platform, a CRM and a viewing calendar that work together. Listings are reviewed before they go live, so serious buyers and tenants can trust what they see.</p>
      </section>
      <section className="container-page mt-14 grid gap-5 md:grid-cols-2">
        {FEATURES.map(([t, b], i) => (
          <div key={t} className={i % 3 === 0 ? 'card bg-mint/40 p-8' : 'card p-8'}>
            <h2 className="text-2xl font-bold">{t}</h2>
            <p className="mt-3 text-muted">{b}</p>
          </div>
        ))}
      </section>
      <section className="container-page mt-14 grid gap-5 md:grid-cols-2">
        <div className="card p-8">
          <h2 className="text-2xl font-bold">Register an agency</h2>
          <p className="mt-2 text-muted">Applications are reviewed by our team before activation.</p>
          <Link href="/agency/apply" className="mt-6 inline-flex rounded-full bg-primary px-6 py-3 font-semibold text-on-primary">Apply as an agency</Link>
        </div>
        <div className="card p-8">
          <h2 className="text-2xl font-bold">Independent agent</h2>
          <p className="mt-2 text-muted">Work on your own? Apply for an agent profile. Joining an agency instead? Ask your agency admin for an invitation.</p>
          <Link href="/agency/apply?independent=1" className="mt-6 inline-flex rounded-full border border-line px-6 py-3 font-semibold hover:border-secondary">Apply as an independent agent</Link>
        </div>
      </section>
    </div>
  );
}
