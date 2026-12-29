import type { ServerEnv } from '@dwell-east/config';
import { DomainError } from '@dwell-east/domain';

/** Transactional email. Provider selection is pending client decision; Resend adapter implemented, SMTP documented. */
export interface EmailGateway {
  send(input: { to: string; subject: string; text: string; html?: string; headers?: Record<string, string>; idempotencyKey: string }): Promise<{ messageId: string }>;
}

export function createEmailGateway(env: ServerEnv, fetchImpl: typeof fetch = fetch): EmailGateway | null {
  if (env.EMAIL_PROVIDER === 'resend' && env.RESEND_API_KEY && env.EMAIL_FROM) {
    return {
      async send({ to, subject, text, html, headers, idempotencyKey }) {
        const res = await fetchImpl('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
          body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, text, html, headers }),
          signal: AbortSignal.timeout(15_000),
        });
        const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
        if (!res.ok || !json.id) throw new DomainError('INTEGRATION_FAILED', `Email send failed: ${json.message ?? res.status}`);
        return { messageId: json.id };
      },
    };
  }
  return null;
}
