import { createSign } from 'node:crypto';
import type { ServerEnv } from '@dwell-east/config';
import type { ConnectionId, PostAsset, SocialPlatform } from '@dwell-east/domain';
import { GRAPH_VERSION } from './whatsapp';

/**
 * Marketing connections, through each platform's official API only. A connector exists only when all its values are set,
 * so callers can never mistake a missing connection for a working one. Nothing here returns made-up figures: a failed
 * call throws.
 */
export interface PublishRequest { title: string; text: string; link: string | null; assets: PostAsset[] }
export interface Connector {
  /** A cheap read that proves the credentials work. Returns the account name. */
  test: () => Promise<string>;
  publish?: {
    platform: SocialPlatform;
    /** Why this post cannot be published through the API, or null. */
    problem: (r: Pick<PublishRequest, 'assets'>) => string | null;
    send: (r: PublishRequest) => Promise<{ id: string; url: string | null }>;
  };
  /** Figures reported by the platform for the period, by name. */
  insights?: (from: string, to: string) => Promise<Record<string, number>>;
}
export type MarketingConnectors = Partial<Record<ConnectionId, Connector>>;

/**
 * `sent: false` means the platform definitely did not publish, so trying again is safe. `sent: 'unknown'` means it may
 * have (timeout, dropped connection, server error): a person must look before anything is sent again.
 */
export class PublishError extends Error {
  constructor(message: string, readonly sent: false | 'unknown') { super(message); }
}

const LINKEDIN_VERSION = '202611';
const GOOGLE_ADS_VERSION = 'v26';
const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;
type Json = Record<string, unknown>;

export function createMarketingConnectors(env: ServerEnv, fetchImpl: typeof fetch = fetch, wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))): MarketingConnectors {
  /** Error text comes from the provider's message only; tokens travel in headers, never in the URL we might log. */
  async function call(url: string, init: { method?: string; headers?: Record<string, string>; body?: unknown } = {}) {
    let res: Response;
    try {
      res = await fetchImpl(url, { method: init.method ?? 'GET', headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers }, body: init.body ? JSON.stringify(init.body) : undefined, signal: AbortSignal.timeout(20_000) });
    } catch { throw new PublishError('No answer from the platform', 'unknown'); }
    const json = (await res.json().catch(() => ({}))) as Json;
    if (!res.ok) {
      const e = (Array.isArray(json) ? json[0] : json) as { error?: { message?: string } | string; message?: string };
      const message = (typeof e?.error === 'object' ? e.error.message : e?.error) ?? e?.message ?? 'no reason given';
      throw new PublishError(`${res.status}: ${message}`.slice(0, 300), res.status >= 500 ? 'unknown' : false);
    }
    return { json, headers: res.headers };
  }
  /** Steps before the final publish call create nothing public, so any failure there is safe to repeat. */
  const beforePublish = <T>(p: Promise<T>) => p.catch((e: Error) => { throw new PublishError(e.message, false); });
  const withLink = (r: PublishRequest) => [r.text, r.link].filter(Boolean).join('\n\n');
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
  const need = (v: unknown, what: string) => { if (typeof v !== 'string' || !v) throw new PublishError(`The platform did not return ${what}`, 'unknown'); return v; };
  const out: MarketingConnectors = {};

  const { META_PAGE_ID: page, META_PAGE_ACCESS_TOKEN: metaToken, META_INSTAGRAM_ACCOUNT_ID: ig } = env;
  if (page && metaToken) {
    const headers = bearer(metaToken);
    out.FACEBOOK = {
      test: async () => need((await call(`${GRAPH}/${page}?fields=name`, { headers })).json.name, 'the page name'),
      publish: {
        platform: 'FACEBOOK',
        problem: ({ assets }) => (assets.length > 1 ? 'Automatic Facebook posts can carry one image' : null),
        async send(r) {
          const image = r.assets[0];
          const { json } = image
            ? await call(`${GRAPH}/${page}/photos`, { method: 'POST', headers, body: { url: image.url, message: withLink(r), alt_text_custom: image.alt } })
            : await call(`${GRAPH}/${page}/feed`, { method: 'POST', headers, body: { message: r.text, ...(r.link ? { link: r.link } : {}) } });
          const id = need(json.post_id ?? json.id, 'a post id');
          return { id, url: `https://www.facebook.com/${id}` };
        },
      },
    };
  }
  if (ig && metaToken) {
    const headers = bearer(metaToken);
    out.INSTAGRAM = {
      test: async () => need((await call(`${GRAPH}/${ig}?fields=username`, { headers })).json.username, 'the account name'),
      publish: {
        platform: 'INSTAGRAM',
        problem: ({ assets }) => (assets.length !== 1 ? 'Automatic Instagram posts need exactly one image' : assets[0]!.mimeType !== 'image/jpeg' ? 'Instagram accepts only JPEG images' : null),
        async send(r) {
          const container = await beforePublish(call(`${GRAPH}/${ig}/media`, { method: 'POST', headers, body: { image_url: r.assets[0]!.url, caption: withLink(r) } }).then((x) => need(x.json.id, 'a container id')));
          for (let i = 0; ; i++) {
            const { status_code: s } = (await beforePublish(call(`${GRAPH}/${container}?fields=status_code`, { headers }))).json;
            if (s === 'FINISHED') break;
            if (s === 'ERROR' || s === 'EXPIRED' || i >= 9) throw new PublishError(i >= 9 ? 'Instagram is still preparing the image' : 'Instagram could not use this image', false);
            await wait(3000);
          }
          const id = need((await call(`${GRAPH}/${ig}/media_publish`, { method: 'POST', headers, body: { creation_id: container } })).json.id, 'a post id');
          // It is live now, so a failed lookup of its address must not look like a failed post.
          const url = await call(`${GRAPH}/${id}?fields=permalink`, { headers }).then((x) => (x.json.permalink as string) ?? null, () => null);
          return { id, url };
        },
      },
    };
  }

  const { LINKEDIN_ORGANIZATION_ID: org, LINKEDIN_ACCESS_TOKEN: liToken } = env;
  if (org && liToken) {
    const headers = { ...bearer(liToken), 'X-Restli-Protocol-Version': '2.0.0', 'Linkedin-Version': LINKEDIN_VERSION };
    out.LINKEDIN = {
      test: async () => need((await call(`https://api.linkedin.com/rest/organizations/${org}`, { headers })).json.localizedName, 'the organisation name'),
      publish: {
        platform: 'LINKEDIN',
        problem: ({ assets }) => (assets.length ? 'Automatic LinkedIn posts carry text and a link. Post images by hand' : null),
        async send(r) {
          // These characters are markup in LinkedIn's text format and must be escaped to appear as typed.
          const commentary = withLink(r).replace(/[\\|{}@[\]()<>*_~]/g, '\\$&');
          const res = await call('https://api.linkedin.com/rest/posts', {
            method: 'POST', headers,
            body: { author: `urn:li:organization:${org}`, commentary, visibility: 'PUBLIC', distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] }, lifecycleState: 'PUBLISHED', isReshareDisabledByAuthor: false },
          });
          const id = need(res.headers.get('x-restli-id'), 'a post id');
          return { id, url: `https://www.linkedin.com/feed/update/${id}` };
        },
      },
    };
  }

  if (env.YOUTUBE_CHANNEL_ID && env.YOUTUBE_API_KEY) {
    const channel = async () => {
      const { json } = await call(`https://youtube.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=${encodeURIComponent(env.YOUTUBE_CHANNEL_ID!)}`, { headers: { 'X-Goog-Api-Key': env.YOUTUBE_API_KEY! } });
      const c = (json.items as { snippet: { title: string }; statistics: Record<string, string> }[] | undefined)?.[0];
      if (!c) throw new Error('No channel has this id');
      return c;
    };
    out.YOUTUBE = {
      test: async () => (await channel()).snippet.title,
      insights: async () => { const s = (await channel()).statistics; return { 'Subscribers (to date)': Number(s.subscriberCount), 'Views (to date)': Number(s.viewCount), 'Public videos': Number(s.videoCount) }; },
    };
  }

  const token = async (form: Record<string, string>) => {
    const res = await fetchImpl('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form), signal: AbortSignal.timeout(15_000) });
    const json = (await res.json().catch(() => ({}))) as { access_token?: string; error_description?: string; error?: string };
    if (!json.access_token) throw new Error(`Google sign-in failed: ${json.error_description ?? json.error ?? res.status}`);
    return bearer(json.access_token);
  };
  const { GOOGLE_REPORTING_CLIENT_EMAIL: sa, GOOGLE_REPORTING_PRIVATE_KEY: saKey } = env;
  const serviceAccount = (scope: string) => {
    const iat = Math.floor(Date.now() / 1000);
    const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const unsigned = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss: sa, scope, aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 })}`;
    const signature = createSign('RSA-SHA256').update(unsigned).sign(saKey!.replace(/\\n/g, '\n'), 'base64url');
    return token({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` });
  };
  const today = () => new Date().toISOString().slice(0, 10);
  if (sa && saKey && env.GA4_PROPERTY_ID) {
    const metrics = { Visitors: 'activeUsers', Visits: 'sessions', 'Pages viewed': 'screenPageViews' };
    const report = async (from: string, to: string): Promise<Record<string, number>> => {
      const { json } = await call(`https://analyticsdata.googleapis.com/v1beta/properties/${env.GA4_PROPERTY_ID}:runReport`, { method: 'POST', headers: await serviceAccount('https://www.googleapis.com/auth/analytics.readonly'), body: { dateRanges: [{ startDate: from, endDate: to }], metrics: Object.values(metrics).map((name) => ({ name })) } });
      const row = (json.rows as { metricValues: { value: string }[] }[] | undefined)?.[0];
      return Object.fromEntries(Object.keys(metrics).map((k, i) => [k, Number(row?.metricValues[i]?.value ?? 0)]));
    };
    out.GOOGLE_ANALYTICS = { test: async () => { await report(today(), today()); return `Property ${env.GA4_PROPERTY_ID}`; }, insights: report };
  }
  if (sa && saKey && env.SEARCH_CONSOLE_SITE_URL) {
    const report = async (startDate: string, endDate: string): Promise<Record<string, number>> => {
      const { json } = await call(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(env.SEARCH_CONSOLE_SITE_URL!)}/searchAnalytics/query`, { method: 'POST', headers: await serviceAccount('https://www.googleapis.com/auth/webmasters.readonly'), body: { startDate, endDate } });
      const row = (json.rows as { clicks: number; impressions: number }[] | undefined)?.[0];
      return { 'Search clicks': row?.clicks ?? 0, 'Search impressions': row?.impressions ?? 0 };
    };
    out.SEARCH_CONSOLE = { test: async () => { await report(today(), today()); return env.SEARCH_CONSOLE_SITE_URL!; }, insights: report };
  }
  if (env.GOOGLE_ADS_CLIENT_ID && env.GOOGLE_ADS_CLIENT_SECRET && env.GOOGLE_ADS_REFRESH_TOKEN && env.GOOGLE_ADS_CUSTOMER_ID) {
    const digits = (s: string) => s.replace(/\D/g, '');
    const search = async (query: string) => {
      const headers = {
        ...(await token({ grant_type: 'refresh_token', refresh_token: env.GOOGLE_ADS_REFRESH_TOKEN!, client_id: env.GOOGLE_ADS_CLIENT_ID!, client_secret: env.GOOGLE_ADS_CLIENT_SECRET! })),
        ...(env.GOOGLE_ADS_LOGIN_CUSTOMER_ID ? { 'login-customer-id': digits(env.GOOGLE_ADS_LOGIN_CUSTOMER_ID) } : {}),
        ...(env.GOOGLE_ADS_DEVELOPER_TOKEN ? { 'developer-token': env.GOOGLE_ADS_DEVELOPER_TOKEN } : {}),
      };
      const { json } = await call(`https://googleads.googleapis.com/${GOOGLE_ADS_VERSION}/customers/${digits(env.GOOGLE_ADS_CUSTOMER_ID!)}/googleAds:search`, { method: 'POST', headers, body: { query } });
      return (json.results as { customer?: { descriptiveName?: string; currencyCode?: string }; metrics?: Record<string, string | number> }[] | undefined)?.[0];
    };
    out.GOOGLE_ADS = {
      test: async () => (await search('SELECT customer.descriptive_name FROM customer LIMIT 1'))?.customer?.descriptiveName ?? `Customer ${env.GOOGLE_ADS_CUSTOMER_ID}`,
      insights: async (from, to) => {
        const r = await search(`SELECT customer.currency_code, metrics.cost_micros, metrics.clicks, metrics.impressions, metrics.conversions FROM customer WHERE segments.date BETWEEN '${from}' AND '${to}'`);
        const m = r?.metrics ?? {};
        return { [`Ad cost${r?.customer?.currencyCode ? ` (${r.customer.currencyCode})` : ''}`]: Number(m.costMicros ?? 0) / 1_000_000, 'Ad clicks': Number(m.clicks ?? 0), 'Ad impressions': Number(m.impressions ?? 0), 'Ad conversions': Number(m.conversions ?? 0) };
      },
    };
  }

  if (env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN) {
    out.WHATSAPP = { test: async () => need((await call(`${GRAPH}/${env.WHATSAPP_PHONE_NUMBER_ID}?fields=verified_name`, { headers: bearer(env.WHATSAPP_ACCESS_TOKEN!) })).json.verified_name, 'the business name') };
  }
  return out;
}

/** What each connection is for and how to set it up. Names of settings only; values are never sent to the browser. */
export const CONNECTION_GUIDE: Record<ConnectionId, { name: string; does: string; settings: (keyof ServerEnv)[]; steps: string[]; byHand?: string }> = {
  FACEBOOK: { name: 'Facebook Page', does: 'Publishes approved posts with text, a link and one image.', settings: ['META_PAGE_ID', 'META_PAGE_ACCESS_TOKEN'], steps: ['Create a Business app at developers.facebook.com and link it to your Meta Business account.', 'Ask Meta to approve pages_manage_posts and pages_read_engagement.', 'Create a long-lived access token for the Page and copy the Page id.'] },
  INSTAGRAM: { name: 'Instagram', does: 'Publishes approved posts with one JPEG image.', settings: ['META_INSTAGRAM_ACCOUNT_ID', 'META_PAGE_ACCESS_TOKEN'], steps: ['Switch Instagram to a professional account and link it to the Facebook Page.', 'Add instagram_basic and instagram_content_publish to the same Meta app.', 'Copy the Instagram account id.'] },
  LINKEDIN: { name: 'LinkedIn Page', does: 'Publishes approved posts with text and a link.', settings: ['LINKEDIN_ORGANIZATION_ID', 'LINKEDIN_ACCESS_TOKEN'], steps: ['Create an app at linkedin.com/developers and verify it with the company Page.', 'Apply for the Community Management API (w_organization_social and rw_organization_admin).', 'Sign in as a Page administrator to create the token. LinkedIn tokens expire, so plan to renew it.'] },
  TIKTOK: { name: 'TikTok', does: 'Posts are planned and approved here, then posted by hand.', settings: [], steps: ['TikTok keeps API posts private until it has audited the app.', 'If you want automatic posting, apply for the Content Posting API audit first. The connection can be built once it passes.'], byHand: 'TikTok has not audited an app for Dwell East, so it cannot publish publicly.' },
  YOUTUBE: { name: 'YouTube', does: 'Reads channel totals. Videos are uploaded by hand.', settings: ['YOUTUBE_CHANNEL_ID', 'YOUTUBE_API_KEY'], steps: ['Turn on the YouTube Data API in a Google Cloud project.', 'Create an API key limited to that API.', 'Copy the channel id from YouTube Studio.'] },
  GOOGLE_ADS: { name: 'Google Ads', does: 'Reads cost, clicks, impressions and conversions.', settings: ['GOOGLE_ADS_CLIENT_ID', 'GOOGLE_ADS_CLIENT_SECRET', 'GOOGLE_ADS_REFRESH_TOKEN', 'GOOGLE_ADS_CUSTOMER_ID'], steps: ['Turn on the Google Ads API in a Google Cloud project and create an OAuth client.', 'Sign in once with an account that can see the ads to get a refresh token.', 'If you use a manager account, also set GOOGLE_ADS_LOGIN_CUSTOMER_ID. If Google gave you a developer token, set GOOGLE_ADS_DEVELOPER_TOKEN.'] },
  GOOGLE_ANALYTICS: { name: 'Google Analytics', does: 'Reads visitors, visits and pages viewed.', settings: ['GA4_PROPERTY_ID', 'GOOGLE_REPORTING_CLIENT_EMAIL', 'GOOGLE_REPORTING_PRIVATE_KEY'], steps: ['The website does not load Google Analytics today. Add the tag, with visitor consent, before expecting figures.', 'Turn on the Analytics Data API and create a service account.', 'Give the service account Viewer access to the GA4 property.'] },
  SEARCH_CONSOLE: { name: 'Google Search Console', does: 'Reads clicks and impressions from Google Search.', settings: ['SEARCH_CONSOLE_SITE_URL', 'GOOGLE_REPORTING_CLIENT_EMAIL', 'GOOGLE_REPORTING_PRIVATE_KEY'], steps: ['Verify the website in Search Console.', 'Turn on the Search Console API and create a service account.', 'Add the service account as a user of the property.'] },
  EMAIL: { name: 'Marketing email (Resend)', does: 'Sends approved emails to people who opted in.', settings: ['EMAIL_PROVIDER', 'EMAIL_FROM', 'RESEND_API_KEY'], steps: ['Create a Resend account and verify the sending domain.', 'Create an API key that can send.', 'Set EMAIL_PROVIDER to resend.'] },
  WHATSAPP: { name: 'WhatsApp Business', does: 'Sends service messages to people who opted in. It is not used for marketing.', settings: ['WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_APP_SECRET'], steps: ['Add WhatsApp to the Meta app and register a phone number.', 'Get the message templates approved.', 'Create a system user token, and point the webhook at /api/v1/webhooks/whatsapp.'] },
};
