import { createHmac, timingSafeEqual } from 'node:crypto';
import type { ServerEnv } from '@dwell-east/config';
import { DomainError } from '@dwell-east/domain';

/**
 * WhatsApp Business Platform (Meta Cloud API). Business-initiated messages must use pre-approved templates and only go
 * to users who opted in. A successful submission is recorded as SUBMITTED; DELIVERED/READ/FAILED come only from the
 * status webhook.
 */
export interface WhatsAppGateway {
  sendTemplate(input: { to: string; template: string; language: string; bodyParams: string[] }): Promise<{ messageId: string }>;
  verifySignature(rawBody: string, signatureHeader: string | null): boolean;
}

/** Meta retires versions about two years after release (v21.0 stops on 21 January 2027). Shared with the marketing connectors. */
export const GRAPH_VERSION = 'v27.0';

export function createWhatsAppGateway(env: ServerEnv, fetchImpl: typeof fetch = fetch): WhatsAppGateway | null {
  const { WHATSAPP_PHONE_NUMBER_ID: phoneId, WHATSAPP_ACCESS_TOKEN: token, WHATSAPP_APP_SECRET: appSecret } = env;
  if (!phoneId || !token) return null;
  return {
    async sendTemplate({ to, template, language, bodyParams }) {
      const res = await fetchImpl(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneId}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messaging_product: 'whatsapp', to, type: 'template',
          template: { name: template, language: { code: language }, components: bodyParams.length ? [{ type: 'body', parameters: bodyParams.map((text) => ({ type: 'text', text })) }] : [] },
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message: string } };
      if (!res.ok || !json.messages?.[0]) throw new DomainError('INTEGRATION_FAILED', `WhatsApp send failed: ${json.error?.message ?? res.status}`);
      return { messageId: json.messages[0].id };
    },
    verifySignature(rawBody, header) {
      if (!appSecret || !header?.startsWith('sha256=')) return false;
      const expected = createHmac('sha256', appSecret).update(rawBody).digest('hex');
      const a = Buffer.from(header.slice(7), 'hex');
      const b = Buffer.from(expected, 'hex');
      return a.length === b.length && timingSafeEqual(a, b);
    },
  };
}
