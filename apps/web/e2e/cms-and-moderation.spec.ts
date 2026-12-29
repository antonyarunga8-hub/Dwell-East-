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

test('CMS landing pages, announcements and footer links appear on the site, and slugs stay unique', async ({ page, request }) => {
  await seed(request);
  const stamp = Date.now();
  const publish = async (type: string, slug: string, title: string, blocks: unknown[]) => {
    const made = await api<{ document?: { id: string }; id?: string }>(request, 'POST', '/api/v1/cms/documents', 'dev-editor', { type, slug, title });
    expect(made.status, `${type} created`).toBe(200);
    const id = (made.json!.data!.document?.id ?? made.json!.data!.id)!;
    const seo = { title: `${title} on Dwell East`, description: 'Published by the end-to-end suite to verify that this type of content reaches the site.' };
    expect((await api(request, 'PUT', `/api/v1/cms/documents/${id}`, 'dev-editor', { title, blocks, seo })).status).toBe(200);
    for (const [as, action] of [['dev-editor', 'SUBMIT_FOR_REVIEW'], ['dev-publisher', 'APPROVE'], ['dev-publisher', 'PUBLISH']] as const) expect((await api(request, 'POST', `/api/v1/cms/documents/${id}/workflow`, as, { action })).status, `${type} ${action}`).toBe(200);
    return id;
  };
  const slug = `landing-${stamp}`;
  await publish('LANDING_PAGE', slug, `Landing ${stamp}`, [{ type: 'richText', markdown: 'Homes near the school run.' }]);
  const banner = await publish('BANNER', `banner-${stamp}`, `Banner ${stamp}`, [{ type: 'banner', message: `Office closed on Friday ${stamp}`, tone: 'info' }]);
  const footer = await publish('FOOTER', `footer-${stamp}`, `Footer ${stamp}`, [{ type: 'callToAction', heading: 'Careers', cta: { label: `Careers ${stamp}`, href: `/${slug}` } }]);
  // A page cannot take the address of a landing page.
  expect((await api(request, 'POST', '/api/v1/cms/documents', 'dev-editor', { type: 'PAGE', slug, title: 'Same address' })).status).toBe(409);

  expect((await page.goto(`/${slug}`))?.status()).toBe(200);
  await expect(page.getByText('Homes near the school run.')).toBeVisible();
  await expect(async () => {
    await page.goto('/support');
    await expect(page.getByRole('complementary', { name: 'Announcement' })).toContainText(`Office closed on Friday ${stamp}`, { timeout: 1000 });
    await expect(page.getByRole('contentinfo').getByRole('link', { name: `Careers ${stamp}` })).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  for (const id of [banner, footer]) await api(request, 'POST', `/api/v1/cms/documents/${id}/workflow`, 'dev-publisher', { action: 'ARCHIVE' });
});
