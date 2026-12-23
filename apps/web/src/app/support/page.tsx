import type { Metadata } from 'next';
import { SupportForm } from './support-form';

export const metadata: Metadata = { title: 'Help & support', description: 'Contact the Dwell East team about your account, a listing, a payment or privacy.', alternates: { canonical: '/support' } };

export default function SupportPage() {
  return (
    <div className="container-page grid gap-10 pt-12 md:grid-cols-[1fr_1.2fr]">
      <div>
        <p className="eyebrow">Support</p>
        <h1 className="mt-2 text-4xl font-extrabold">How can we help?</h1>
        <p className="mt-4 text-muted">Questions about an account, a listing, or a payment — or want to report a suspicious listing? Send us a message and our team will reply by email.</p>
        <p className="mt-4 text-sm text-muted">For data-protection requests (access, correction, deletion), choose &ldquo;Privacy&rdquo;.</p>
      </div>
      <div className="card p-7"><SupportForm /></div>
    </div>
  );
}
