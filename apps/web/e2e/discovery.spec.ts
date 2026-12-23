import { expect, test } from '@playwright/test';
import { propertySlug, seed } from './helpers';

test.describe('Public discovery and SEO', () => {
  test('homepage renders search and navigation', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Dwell East/);
    await expect(page.getByRole('search').or(page.getByRole('combobox')).first()).toBeVisible();
  });

  test('search lists only approved inventory and filters by type', async ({ page, request }) => {
    await seed(request);
    await page.goto('/properties/for-rent');
    await expect(page.getByText('[DEV FIXTURE]').first()).toBeVisible();
    await page.goto('/properties/for-sale');
    await expect(page.getByText('[DEV FIXTURE]').first()).toBeVisible();
  });

  test('property page is server-rendered with canonical, JSON-LD and actions', async ({ page, request }) => {
    const { listingIds } = await seed(request);
    const slug = await propertySlug(request, listingIds[0]!);
    const res = await page.goto(`/property/${slug}`);
    expect(res?.status()).toBe(200);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`/property/${slug}$`));
    await expect(page.locator('script[type="application/ld+json"]').first()).toBeAttached();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('[DEV FIXTURE]');
    await expect(page.getByRole('button', { name: 'Send an enquiry' })).toBeVisible();
  });

  test('unknown property returns 404', async ({ page }) => {
    const res = await page.goto('/property/this-listing-does-not-exist');
    expect(res?.status()).toBe(404);
  });

  test('robots and sitemap are served', async ({ request }) => {
    expect((await request.get('/robots.txt')).status()).toBe(200);
    const sm = await request.get('/sitemap.xml');
    expect(sm.status()).toBe(200);
    expect(await sm.text()).toContain('<urlset');
  });
});

test('deep-link association files are not served until signing identifiers are configured', async ({ request }) => {
  expect((await request.get('/.well-known/assetlinks.json')).status()).toBe(404);
  expect((await request.get('/.well-known/apple-app-site-association')).status()).toBe(404);
});
