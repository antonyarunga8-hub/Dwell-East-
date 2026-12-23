import { expect, test } from '@playwright/test';
import { api, seed } from './helpers';

test('Test C — CMS draft → review → approve → publish appears on the public site', async ({ page, request }) => {
  await seed(request);
  const slug = `e2e-page-${Date.now()}`;
  const created = await api<{ document: { id: string } }>(request, 'POST', '/api/v1/cms/documents', 'dev-editor', { type: 'PAGE', slug, title: 'E2E published page' });
  expect(created.status).toBe(200);
  const id = created.json!.data!.document.id;
  const draft = {
    title: 'E2E published page',
    blocks: [{ type: 'richText', markdown: 'Hello from an **approved** CMS page. <script>window.__pwned = 1</script>' }],
    seo: { title: 'E2E published page title', description: 'A test page created by the end-to-end suite to verify the CMS publishing workflow end to end.' },
  };
  expect((await api(request, 'PUT', `/api/v1/cms/documents/${id}`, 'dev-editor', draft)).status).toBe(200);

  // Not public while a draft.
  expect((await page.goto(`/${slug}`))?.status()).toBe(404);

  expect((await api(request, 'POST', `/api/v1/cms/documents/${id}/workflow`, 'dev-editor', { action: 'SUBMIT_FOR_REVIEW' })).status).toBe(200);
  // Editors cannot approve or publish.
  expect((await api(request, 'POST', `/api/v1/cms/documents/${id}/workflow`, 'dev-editor', { action: 'APPROVE' })).status).toBe(403);
  expect((await api(request, 'POST', `/api/v1/cms/documents/${id}/workflow`, 'dev-publisher', { action: 'APPROVE' })).status).toBe(200);
  expect((await api(request, 'POST', `/api/v1/cms/documents/${id}/workflow`, 'dev-publisher', { action: 'PUBLISH' })).status).toBe(200);

  const res = await page.goto(`/${slug}`);
  expect(res?.status()).toBe(200);
  await expect(page).toHaveTitle(/E2E published page title/);
  await expect(page.getByText('Hello from an')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();

  const revisions = await api<unknown[]>(request, 'GET', `/api/v1/cms/documents/${id}/revisions`, 'dev-publisher');
  expect(revisions.json!.data!.length).toBeGreaterThan(0);

  expect((await api(request, 'POST', `/api/v1/cms/documents/${id}/workflow`, 'dev-publisher', { action: 'ARCHIVE' })).status).toBe(200);
  expect((await page.goto(`/${slug}`))?.status()).toBe(404);
});

test('admin APIs reject customers; admin portal gates by role', async ({ page, request }) => {
  await seed(request);
  expect((await api(request, 'GET', '/api/v1/admin/audit', 'dev-customer')).status).toBe(403);
  expect((await api(request, 'GET', '/api/v1/admin/audit', null)).status).toBe(401);
  expect((await api(request, 'GET', '/api/v1/admin/audit', 'dev-admin')).status).toBe(200);
  await page.addInitScript(() => window.localStorage.setItem('de_dev_uid', 'dev-customer'));
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: /don.t have access/i })).toBeVisible();
});
