import type { ServerEnv } from '@dwell-east/config';
import { DomainError } from '@dwell-east/domain';

/**
 * Safaricom Daraja (M-Pesa Express / STK Push) gateway. Real HTTP integration; returns null when credentials are
 * absent so callers report INTEGRATION_UNAVAILABLE instead of simulating success.
 */
export interface StkPushRequest {
  amount: number; // whole KES
  msisdn: string; // 2547XXXXXXXX
  accountReference: string; // max 12 chars
  description: string; // max 13 chars
}
export interface StkPushResponse {
  merchantRequestId: string;
  checkoutRequestId: string;
  responseCode: string;
  responseDescription: string;
  customerMessage: string;
}
export interface StkQueryResponse {
  resultCode: number | null; // null when still processing
  resultDesc: string;
  raw: unknown;
}
export interface DarajaGateway {
  readonly environment: 'sandbox' | 'production';
  stkPush(req: StkPushRequest): Promise<StkPushResponse>;
  stkQuery(checkoutRequestId: string): Promise<StkQueryResponse>;
}

const BASE = { sandbox: 'https://sandbox.safaricom.co.ke', production: 'https://api.safaricom.co.ke' } as const;

/** Daraja timestamps are in East Africa Time: YYYYMMDDHHmmss. */
export function darajaTimestamp(d: Date): string {
  const eat = new Date(d.getTime() + 3 * 3600_000);
  const p = (n: number) => n.toString().padStart(2, '0');
  return `${eat.getUTCFullYear()}${p(eat.getUTCMonth() + 1)}${p(eat.getUTCDate())}${p(eat.getUTCHours())}${p(eat.getUTCMinutes())}${p(eat.getUTCSeconds())}`;
}

export function darajaPassword(shortcode: string, passkey: string, timestamp: string): string {
  return Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');
}

export function createDarajaGateway(env: ServerEnv, fetchImpl: typeof fetch = fetch): DarajaGateway | null {
  const { DARAJA_CONSUMER_KEY: key, DARAJA_CONSUMER_SECRET: secret, DARAJA_SHORTCODE: shortcode, DARAJA_PASSKEY: passkey, DARAJA_CALLBACK_URL: callbackUrl, DARAJA_CALLBACK_TOKEN: cbToken } = env;
  if (!key || !secret || !shortcode || !passkey || !callbackUrl || !cbToken) return null;
  const base = BASE[env.DARAJA_ENV];
  let token: { value: string; expiresAt: number } | null = null;

  async function accessToken(): Promise<string> {
    if (token && token.expiresAt > Date.now() + 30_000) return token.value;
    const res = await fetchImpl(`${base}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}` },
    });
    if (!res.ok) throw new DomainError('INTEGRATION_FAILED', `Daraja auth failed (${res.status})`);
    const json = (await res.json()) as { access_token: string; expires_in: string };
    token = { value: json.access_token, expiresAt: Date.now() + Number(json.expires_in) * 1000 };
    return token.value;
  }

  async function post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetchImpl(`${base}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    const json = (await res.json().catch(() => ({}))) as T & { errorMessage?: string; errorCode?: string };
    if (!res.ok) throw new DomainError('INTEGRATION_FAILED', `Daraja ${path} failed: ${json.errorMessage ?? res.status}`, { errorCode: json.errorCode });
    return json;
  }

  // The callback URL carries a secret path token so forged callbacks are rejected (Daraja does not sign callbacks).
  const callback = `${callbackUrl.replace(/\/$/, '')}/${cbToken}`;

  return {
    environment: env.DARAJA_ENV,
    async stkPush(req) {
      const ts = darajaTimestamp(new Date());
      const r = await post<{ MerchantRequestID: string; CheckoutRequestID: string; ResponseCode: string; ResponseDescription: string; CustomerMessage: string }>(
        '/mpesa/stkpush/v1/processrequest',
        {
          BusinessShortCode: shortcode,
          Password: darajaPassword(shortcode, passkey, ts),
          Timestamp: ts,
          TransactionType: 'CustomerPayBillOnline',
          Amount: Math.round(req.amount),
          PartyA: req.msisdn,
          PartyB: shortcode,
          PhoneNumber: req.msisdn,
          CallBackURL: callback,
          AccountReference: req.accountReference.slice(0, 12),
          TransactionDesc: req.description.slice(0, 13),
        },
      );
      if (r.ResponseCode !== '0') throw new DomainError('INTEGRATION_FAILED', r.ResponseDescription || 'STK push rejected');
      return { merchantRequestId: r.MerchantRequestID, checkoutRequestId: r.CheckoutRequestID, responseCode: r.ResponseCode, responseDescription: r.ResponseDescription, customerMessage: r.CustomerMessage };
    },
    async stkQuery(checkoutRequestId) {
      const ts = darajaTimestamp(new Date());
      try {
        const r = await post<{ ResultCode?: string; ResultDesc?: string }>('/mpesa/stkpushquery/v1/query', {
          BusinessShortCode: shortcode, Password: darajaPassword(shortcode, passkey, ts), Timestamp: ts, CheckoutRequestID: checkoutRequestId,
        });
        return { resultCode: r.ResultCode != null ? Number(r.ResultCode) : null, resultDesc: r.ResultDesc ?? '', raw: r };
      } catch (e) {
        // "The transaction is being processed" is returned as an error (500.001.1001) while pending.
        const code = ((e as DomainError).details as { errorCode?: string } | undefined)?.errorCode;
        if (code === '500.001.1001') return { resultCode: null, resultDesc: 'Still processing', raw: null };
        throw e;
      }
    },
  };
}
