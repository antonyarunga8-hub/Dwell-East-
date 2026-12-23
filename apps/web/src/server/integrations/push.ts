import { DomainError } from '@dwell-east/domain';

/** Expo push notifications (relays to FCM/APNs). Tokens are registered by the mobile app per device. */
export interface PushGateway {
  send(input: { tokens: string[]; title: string; body: string; data?: Record<string, string> }): Promise<{ ticketIds: string[] }>;
}

export function createExpoPushGateway(fetchImpl: typeof fetch = fetch): PushGateway {
  return {
    async send({ tokens, title, body, data }) {
      if (tokens.length === 0) return { ticketIds: [] };
      const res = await fetchImpl('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(tokens.map((to) => ({ to, title, body, data, sound: 'default' }))),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json().catch(() => ({}))) as { data?: { status: string; id?: string; message?: string }[] };
      if (!res.ok || !json.data) throw new DomainError('INTEGRATION_FAILED', `Push send failed (${res.status})`);
      const errors = json.data.filter((t) => t.status === 'error');
      if (errors.length === json.data.length) throw new DomainError('INTEGRATION_FAILED', errors[0]?.message ?? 'Push rejected');
      return { ticketIds: json.data.filter((t) => t.id).map((t) => t.id!) };
    },
  };
}
