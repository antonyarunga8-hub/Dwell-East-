import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { api, seed } from './helpers';

const toast = (page: Page, text: string | RegExp) => expect(page.getByRole('status').filter({ hasText: text }).first()).toBeVisible();
const become = async (page: Page, uid: string) => { await page.goto('/privacy'); await page.evaluate((u) => window.localStorage.setItem('de_dev_uid', u), uid); };

test('Marketing engine — the 90-day plan loads as drafts that a person must approve', async ({ page, request }) => {
  test.setTimeout(180_000);
  await seed(request);
  await become(page, 'dev-marketing-manager');
  await page.goto('/marketing/plan');
  await expect(page.getByRole('heading', { level: 3, name: /^Week 1:/ })).toBeVisible();
  await page.getByRole('button', { name: 'Load this month' }).click();
  await page.getByRole('button', { name: 'Add the drafts' }).click();
  await toast(page, 'Month loaded as drafts');
  await expect(page.getByText('Loaded into the calendar')).toBeVisible();

  // Every loaded post is a draft: nothing is approved, scheduled or published by loading.
  const range = { from: new Date().toISOString(), to: new Date(Date.now() + 45 * 86400_000).toISOString() };
  const posts = await api<{ title: string; scheduledFor: string; status: string; niche?: string | null }[]>(request, 'GET', `/api/v1/marketing/posts?from=${range.from}&to=${range.to}`, 'dev-marketing-manager');
  const list = posts.json!.data!;
  expect(list.length).toBeGreaterThan(20);
  expect(list.filter((p) => p.niche && p.status !== 'DRAFT')).toEqual([]);
  // The plan starts next Monday, which can be this month or the next one.
  const title = 'Why finding a home feels harder than it should';
  const monthOf = (t: number) => { const d = new Date(t + 3 * 3600_000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); }; // in Nairobi
  const first = list.find((p) => p.title === title)!;
  await page.goto('/marketing/calendar');
  await page.getByRole('tab', { name: 'List' }).click();
  for (let n = monthOf(Date.parse(first.scheduledFor)) - monthOf(Date.now()); n > 0; n--) await page.getByRole('button', { name: 'Next month' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: title }).getByText('Draft', { exact: true }).first()).toBeVisible();

  // Someone outside marketing cannot change the brand.
  const brand = await api<Record<string, unknown>>(request, 'GET', '/api/v1/marketing/brand', 'dev-marketing-manager');
  expect((await api(request, 'PUT', '/api/v1/marketing/brand', 'dev-marketing-manager', brand.json!.data)).status).toBe(200);
  expect((await api(request, 'PUT', '/api/v1/marketing/brand', 'dev-agent', brand.json!.data)).status).toBe(403);
});

test('Marketing engine — niches, brand rules and the assistant are honest and saved', async ({ page, request }) => {
  test.setTimeout(120_000);
  await seed(request);
  await become(page, 'dev-marketing-manager');
  await page.goto('/marketing/niches');
  await page.locator('main a[href^="/marketing/niches/"]').first().click();
  await expect(page).toHaveURL(/\/marketing\/niches\/[A-Za-z_-]+/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await page.goto('/marketing/brand');
  await page.getByRole('button', { name: /^Edit/ }).click();
  const voice = `Plain, warm and exact. ${Date.now()}`;
  await page.getByLabel('Voice').fill(voice);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await toast(page, 'Brand rules saved');
  await page.reload();
  await expect(page.getByText(voice)).toBeVisible();

  // No provider is connected here, so the assistant says so and offers nothing it cannot do.
  await page.goto('/marketing/assistant');
  await expect(page.getByText('Not set up')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Not available yet' })).toBeDisabled();
  expect((await api(request, 'GET', '/api/v1/marketing/ai', 'dev-customer')).status).toBe(403);
});

test('Marketing engine — an agent records the customer type on a lead', async ({ page, request }) => {
  const { listingIds } = await seed(request);
  const made = await api<{ leadId: string }>(request, 'POST', '/api/v1/enquiries', null, { propertyId: listingIds[0], name: 'E2E Niche', phone: `0713${String(Date.now()).slice(-6)}`, message: 'Is this home still available to view?', consentToContact: true });
  expect(made.status).toBe(200);
  await become(page, 'dev-agent');
  await page.goto(`/agent/leads/${made.json!.data!.leadId}`);
  await page.getByLabel('Customer type').selectOption({ index: 1 });
  await toast(page, 'Customer type saved');
  await page.reload();
  await expect(page.getByLabel('Customer type')).not.toHaveValue('');
});

/** Reads the routes from the source, so a route added later is checked too. Unsubscribing is meant to be public. */
test('Marketing API — every route refuses visitors, customers and agents', async ({ playwright, baseURL, request }) => {
  await seed(request); // the accounts must exist, or every answer is "not signed in"
  const root = join(import.meta.dirname, '../src/app/api/v1/marketing');
  const routes = (readdirSync(root, { recursive: true }) as string[]).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('route.ts') && f !== 'unsubscribe/route.ts');
  expect(routes.length).toBeGreaterThan(35);
  const wrong: string[] = [];
  let calls = 0;
  for (const f of routes) {
    const path = `/api/v1/marketing/${f.replace('/route.ts', '')}`.replace('niches/[id]', 'niches/STUDENTS').replace(/\[\w+\]/g, 'missing');
    for (const [, method] of readFileSync(join(root, f), 'utf8').matchAll(/export const (GET|POST|PUT|PATCH|DELETE)\b/g)) {
      for (const who of [null, 'dev-customer', 'dev-agent']) {
        const r = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { 'x-real-ip': `refusal-${++calls}` } });
        const { status, json } = await api(r, method as 'GET', path, who, method === 'GET' ? undefined : {});
        await r.dispose();
        // An empty body may be turned away as invalid before the permission check. It must never be accepted.
        const refused = who === null ? status === 401 : status === 403 || json?.error?.code === 'VALIDATION_FAILED';
        if (!refused) wrong.push(`${method} ${path} as ${who ?? 'visitor'}: ${status}`);
      }
    }
  }
  expect(wrong).toEqual([]);
});
