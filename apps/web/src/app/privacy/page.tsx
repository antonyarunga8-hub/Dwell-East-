import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/layout/legal';

export const metadata: Metadata = { title: 'Privacy policy', description: 'How Dwell East collects, uses and protects personal data under the Kenya Data Protection Act, 2019.', alternates: { canonical: '/privacy' } };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" version="2026-12-draft">
      <h2>Who we are</h2>
      <p>Dwell East operates a property marketplace for Kenya. For this policy, Dwell East is the data controller. [CLIENT TO CONFIRM: registered entity name, address, ODPC registration number and Data Protection Officer contact.]</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Account data:</strong> name, email, phone number, sign-in identifiers.</li>
        <li><strong>Enquiry and viewing data:</strong> messages you send about properties, preferred viewing times, and the outcome recorded by the agent.</li>
        <li><strong>Payment data:</strong> M-Pesa phone number, amount, status and M-Pesa receipt number. We never receive or store your M-Pesa PIN.</li>
        <li><strong>Agent and agency data:</strong> professional profile, licence number and verification evidence.</li>
        <li><strong>Property owner data:</strong> if you ask us to list your home: your contact details, details of the home, and the identity, ownership and mandate papers you give our sourcing team. These papers are stored privately and every time staff open one it is logged.</li>
        <li><strong>How you found us:</strong> the campaign tags in a link you followed, or the name of the site that sent you. We keep this only if you send an enquiry, a viewing request or an owner form.</li>
        <li><strong>Technical data:</strong> IP address (for security and rate limiting), device and push-notification tokens.</li>
      </ul>
      <h2>Why we use it (lawful bases)</h2>
      <ul>
        <li>To connect you with the agent for a property you enquire about — performance of your request and your consent to be contacted.</li>
        <li>To process payments and keep financial records — legal obligation and contract.</li>
        <li>To protect the platform from fraud and abuse — legitimate interest.</li>
        <li>Marketing messages — only with your opt-in, which you can withdraw at any time.</li>
        <li>WhatsApp messages — only after you opt in from your account settings.</li>
      </ul>
      <h2>Who we share it with</h2>
      <p>The agent and agency responsible for the property you contact; service providers acting on our instructions: Google Firebase (hosting, authentication, database, storage), Safaricom (M-Pesa payments), Meta (WhatsApp Business messages, if you opt in), our transactional email provider [CLIENT TO CONFIRM]. Some providers process data outside Kenya; we rely on appropriate safeguards as required by sections 48–50 of the Act. [CLIENT TO CONFIRM transfer assessment.]</p>
      <h2>How long we keep it</h2>
      <p>Account data while your account is active; enquiries and CRM history for 24 months after last activity; payment records for 7 years for tax and audit purposes; audit logs for 24 months. [CLIENT TO CONFIRM retention periods.] See our data-retention schedule in the documentation.</p>
      <h2>Your rights</h2>
      <p>You may request access, correction, deletion, or object to processing, and withdraw consent at any time. Request account deletion from <Link href="/account/settings">account settings</Link> or contact us through <Link href="/support">support</Link>. You may also complain to the Office of the Data Protection Commissioner (odpc.go.ke).</p>
      <h2>Security</h2>
      <p>Encrypted connections, role-based access controls enforced on our servers, audit logs of sensitive actions, and least-privilege access for staff.</p>
    </LegalPage>
  );
}
