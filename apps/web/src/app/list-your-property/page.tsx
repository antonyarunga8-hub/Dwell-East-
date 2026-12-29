import type { Metadata } from 'next';
import Link from 'next/link';
import { OwnerForm } from './owner-form';

export const metadata: Metadata = { title: 'List your property', description: 'Own a home in Nairobi? Tell us about it. Our team checks every property before it is listed for rent or sale on Dwell East.', alternates: { canonical: '/list-your-property' } };

const STEPS = [
  ['We call you', 'A member of our sourcing team contacts you to confirm the details.'],
  ['We check the property', 'We ask for ID, evidence that you own or may let the home, and a written mandate. We also visit.'],
  ['We agree terms', 'You see the commission in writing before anything is listed.'],
  ['It goes live', 'A listing agent takes photos and publishes it after our final review.'],
];

export default function ListYourPropertyPage() {
  return (
    <div className="container-page grid grid-cols-1 gap-10 pt-12 lg:grid-cols-[1fr_1.3fr]">
      <div>
        <p className="eyebrow">For owners and landlords</p>
        <h1 className="mt-2 text-4xl font-extrabold md:text-5xl">List your property with us</h1>
        <p className="mt-4 text-lg text-muted">Tell us about your home. Nothing is published from this form: we speak to you first.</p>
        <ol className="mt-8 space-y-5">
          {STEPS.map(([t, b], i) => <li key={t} className="flex gap-4"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-mint font-bold text-primary-dark" aria-hidden>{i + 1}</span><div><h2 className="font-bold">{t}</h2><p className="text-muted">{b}</p></div></li>)}
        </ol>
        <p className="mt-8 text-sm text-muted">Are you an agent? <Link href="/for-agents" className="underline">Create listings yourself in the agent workspace</Link>.</p>
      </div>
      <div className="card p-6 md:p-8"><OwnerForm /></div>
    </div>
  );
}
