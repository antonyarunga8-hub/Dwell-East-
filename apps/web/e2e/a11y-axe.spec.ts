import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { NICHE_IDS } from '@dwell-east/domain';
import { propertySlug, seed } from './helpers';

/**
 * Automated WCAG 2.1 A and AA scan (axe) in light and dark, on desktop and phone widths. It finds only part of what a
 * person using a screen reader would, so it does not replace that check.
 */
const PAGES = {
  public: ['/', '/properties', '/property/[slug]', '/neighbourhoods', '/support', '/sign-in', '/sign-up', '/privacy', '/list-your-property', '/unsubscribe'],
  'customer and agent': ['/account', '/account/saved', '/account/viewings', '/account/payments', '/account/support', '/account/settings', '/agent', '/agent/leads', '/agent/listings', '/agent/tasks', '/agent/viewings', '/agent/performance', '/agent/availability'],
  marketing: ['/marketing', '/marketing/plan', '/marketing/assistant', '/marketing/niches', '/marketing/niches/[niche]', '/marketing/brand', '/marketing/campaigns', '/marketing/pipeline', '/marketing/calendar', '/marketing/tasks', '/marketing/results', '/marketing/team', '/marketing/connections', '/marketing/activity'],
  administration: ['/sourcing', '/admin', '/admin/moderation', '/admin/listings', '/admin/cms', '/admin/payments', '/admin/users', '/admin/agencies', '/admin/support', '/admin/notifications', '/admin/automation', '/admin/jobs', '/admin/erasure', '/admin/audit', '/admin/settings'],
};
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
test.use({ trace: 'off' }); // recording every page of a scan this size needs gigabytes

for (const [area, paths] of Object.entries(PAGES)) for (const colorScheme of ['light', 'dark'] as const) for (const [name, viewport] of [['desktop', { width: 1280, height: 900 }], ['phone', { width: 375, height: 812 }]] as const) {
  test(`axe — ${area} pages, ${colorScheme}, ${name}`, async ({ page, request }) => {
    test.setTimeout(180_000);
    const { listingIds } = await seed(request);
    const slug = await propertySlug(request, listingIds[0]!);
    await page.setViewportSize(viewport);
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    if (area !== 'public') { await page.goto('/privacy'); await page.evaluate(() => window.localStorage.setItem('de_dev_uid', 'dev-super')); }
    const found: string[] = [];
    for (const p of paths) {
      await page.goto(p.replace('[slug]', slug).replace('[niche]', NICHE_IDS[0]!));
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      for (const v of violations) for (const n of v.nodes.slice(0, 4)) found.push(`${p}: ${v.id} (${v.impact}) ${n.target.join(' ').slice(0, 90)} | ${n.html.slice(0, 160)} | ${(n.any[0]?.message ?? '').slice(0, 160)}`);
    }
    expect(found).toEqual([]);
  });
}

test('axe — no page is wider than a tablet screen', async ({ page, request }) => {
  test.setTimeout(240_000);
  const { listingIds } = await seed(request);
  const slug = await propertySlug(request, listingIds[0]!);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/privacy');
  await page.evaluate(() => window.localStorage.setItem('de_dev_uid', 'dev-super'));
  const wide: string[] = [];
  for (const p of Object.values(PAGES).flat()) {
    await page.goto(p.replace('[slug]', slug).replace('[niche]', NICHE_IDS[0]!));
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    if (await overflow(page) > 0) wide.push(p);
  }
  expect(wide).toEqual([]);
});
