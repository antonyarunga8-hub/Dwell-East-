import { describe, expect, it, vi } from 'vitest';
import { ApiClientError, createApiClient } from './index';

describe('api client', () => {
  it('sends bearer token and unwraps success', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ ok: true, data: { items: [], page: 1, pageSize: 12, total: 0, totalPages: 0 } })));
    const api = createApiClient({ baseUrl: 'https://x.test', getToken: async () => 't0k', fetchImpl: fetchImpl as unknown as typeof fetch });
    const r = await api.properties.search({ location: 'kilimani', bedrooms: 2, amenities: ['GYM', 'PARKING'], q: '' });
    expect(r.total).toBe(0);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://x.test/api/v1/properties?location=kilimani&bedrooms=2&amenities=GYM%2CPARKING');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer t0k');
  });
  it('throws typed errors with field messages', async () => {
    const fetchImpl = async () => new Response(JSON.stringify({ ok: false, error: { code: 'VALIDATION_FAILED', message: 'Invalid', fields: { email: 'Bad' } } }), { status: 400 });
    const api = createApiClient({ baseUrl: '', fetchImpl: fetchImpl as unknown as typeof fetch });
    await expect(api.enquiries.create({} as never)).rejects.toMatchObject({ code: 'VALIDATION_FAILED', status: 400, fields: { email: 'Bad' } });
  });
  it('maps network failures', async () => {
    const api = createApiClient({ baseUrl: '', fetchImpl: (async () => { throw new TypeError('fail'); }) as unknown as typeof fetch });
    await expect(api.me.get()).rejects.toBeInstanceOf(ApiClientError);
  });
  it('downloads private files with the session, and reports refusals', async () => {
    const ok = vi.fn(async () => new Response('file-bytes'));
    const api = createApiClient({ baseUrl: 'https://x.test', getToken: async () => 't0k', fetchImpl: ok as unknown as typeof fetch });
    expect(await (await api.download('/api/v1/doc')).text()).toBe('file-bytes');
    const [url, init] = ok.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://x.test/api/v1/doc');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer t0k');
    const refused = createApiClient({ baseUrl: '', fetchImpl: (async () => new Response(JSON.stringify({ ok: false, error: { code: 'NOT_FOUND', message: 'Not found' } }), { status: 404 })) as unknown as typeof fetch });
    await expect(refused.download('/x')).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
  });
});
