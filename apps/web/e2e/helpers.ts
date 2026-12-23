import { expect, type APIRequestContext, type Page } from '@playwright/test';

export type Seed = { listingIds: string[] };

/** Seeds clearly labelled "[DEV FIXTURE]" data into the in-memory store (refused outside dev/test). */
export async function seed(request: APIRequestContext): Promise<Seed> {
  const res = await request.post('/api/dev/seed?listings=1');
  expect(res.ok()).toBeTruthy();
  return (await res.json()).data as Seed;
}

/** Calls the API as a development identity (header honoured only when DEV_AUTH_ENABLED in dev/test). */
export async function api<T = unknown>(request: APIRequestContext, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, as: string | null, body?: unknown) {
  const res = await request.fetch(path, { method, headers: as ? { 'x-dev-user': as } : {}, data: body === undefined ? undefined : body });
  const json = (await res.json().catch(() => null)) as { ok: boolean; data?: T; error?: { code: string; message: string } } | null;
  return { status: res.status(), json };
}

export async function signInAs(page: Page, uid: string) {
  await page.addInitScript((u) => window.localStorage.setItem('de_dev_uid', u), uid);
}

export async function propertySlug(request: APIRequestContext, id: string) {
  const r = await api<{ property: { slug: string } }>(request, 'GET', `/api/v1/properties/${id}`, null);
  expect(r.status).toBe(200);
  return r.json!.data!.property.slug;
}
