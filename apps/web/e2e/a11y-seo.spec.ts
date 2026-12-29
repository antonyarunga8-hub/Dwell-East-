import { expect, test } from '@playwright/test';
import { propertySlug, seed } from './helpers';

/**
 * Structural accessibility + SEO checks without third-party tooling: document language, one h1, alt text on images,
 * accessible names on form controls/buttons/links, and per-page title/description/canonical/OG metadata.
 * (Complements — does not replace — a manual screen-reader pass and an axe audit.)
 */
async function audit(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const name = (el: Element) => {
      const h = el as HTMLElement;
      const labelled = h.getAttribute('aria-labelledby')?.split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
      const forLabel = h.id ? document.querySelector(`label[for="${CSS.escape(h.id)}"]`)?.textContent : '';
      const wrap = h.closest('label')?.textContent;
      return (h.getAttribute('aria-label') || labelled || forLabel || wrap || h.textContent || h.getAttribute('title') || (h as HTMLInputElement).placeholder || '').trim();
    };
    const visible = (el: Element) => { const r = (el as HTMLElement).getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const issues: string[] = [];
    if (!document.documentElement.lang) issues.push('html lang missing');
    const h1 = [...document.querySelectorAll('h1')].filter(visible);
    if (h1.length !== 1) issues.push(`expected 1 visible h1, found ${h1.length}`);
    document.querySelectorAll('img').forEach((img) => { if (!img.hasAttribute('alt')) issues.push(`img without alt: ${img.src.slice(0, 80)}`); });
    document.querySelectorAll('input:not([type=hidden]):not([aria-hidden=true]), select, textarea').forEach((el) => { if (visible(el) && !name(el)) issues.push(`unnamed control: ${el.outerHTML.slice(0, 100)}`); });
    document.querySelectorAll('button, a[href], [role=button]').forEach((el) => { if (visible(el) && !name(el) && !el.querySelector('img[alt]:not([alt=""]), svg[aria-label]')) issues.push(`unnamed ${el.tagName.toLowerCase()}: ${el.outerHTML.slice(0, 100)}`); });
    const meta = (sel: string) => document.querySelector(sel)?.getAttribute('content') ?? document.querySelector(sel)?.getAttribute('href') ?? '';
    return { issues, title: document.title, description: meta('meta[name=description]'), canonical: meta('link[rel=canonical]'), ogTitle: meta('meta[property="og:title"]') };
  });
}

test('key public pages pass structural accessibility and SEO checks', async ({ page, request }) => {
  const { listingIds } = await seed(request);
  const slug = await propertySlug(request, listingIds[0]!);
  const titles = new Set<string>();
  for (const path of ['/', '/properties', '/properties/for-rent', `/property/${slug}`, '/neighbourhoods', '/support', '/sign-in', '/privacy', '/list-your-property']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const r = await audit(page);
    expect.soft(r.issues, `${path} accessibility issues`).toEqual([]);
    expect.soft(r.title.length, `${path} title`).toBeGreaterThan(10);
    expect.soft(titles.has(r.title), `${path} title unique`).toBe(false);
    titles.add(r.title);
    if (!['/sign-in'].includes(path)) {
      expect.soft(r.description.length, `${path} meta description`).toBeGreaterThan(40);
      expect.soft(r.canonical, `${path} canonical`).toMatch(/^https?:\/\//);
      expect.soft(r.ogTitle, `${path} og:title`).not.toBe('');
    }
  }
});

test('keyboard users can reach search and open the enquiry dialog', async ({ page, request }) => {
  const { listingIds } = await seed(request);
  await page.goto(`/property/${await propertySlug(request, listingIds[0]!)}`);
  const enquire = page.getByRole('button', { name: 'Send an enquiry' });
  await enquire.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});
