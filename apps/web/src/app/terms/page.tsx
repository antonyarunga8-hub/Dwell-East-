import type { Metadata } from 'next';
import { LegalPage } from '@/components/layout/legal';

export const metadata: Metadata = { title: 'Terms of service', description: 'The terms for using the Dwell East property marketplace.', alternates: { canonical: '/terms' } };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service" version="2026-12-draft">
      <h2>The service</h2>
      <p>Dwell East is a marketplace that helps people find homes and connects them with property agents and agencies. Unless stated on a listing, Dwell East is not the landlord, seller or agent for the property.</p>
      <h2>Listings</h2>
      <p>Agents and agencies are responsible for the accuracy of their listings and must hold the authority to market each property and the rights to every photo they upload. Listings are reviewed before publication. A &ldquo;Verified&rdquo; badge appears only where our verification workflow has been completed; it does not guarantee the property or transaction. [CLIENT TO CONFIRM verification policy.]</p>
      <h2>Viewings</h2>
      <p>Viewing requests are confirmed by the agent. Please attend confirmed viewings or cancel in advance from your account.</p>
      <h2>Payments</h2>
      <p>Where a payment is requested through Dwell East, it is processed through M-Pesa. A payment is only confirmed once Safaricom confirms it to our servers. Amounts, refund rules and what a payment secures are stated before you pay. [CLIENT TO CONFIRM deposit and refund policy — payments are disabled until approved.]</p>
      <h2>Acceptable use</h2>
      <p>No fraudulent listings, no harassment, no scraping, no attempts to bypass security. We may suspend accounts that break these rules. Report suspicious listings through Support.</p>
      <h2>Liability</h2>
      <p>[CLIENT TO CONFIRM with counsel: limitation of liability, governing law (Kenya), dispute resolution.]</p>
    </LegalPage>
  );
}
