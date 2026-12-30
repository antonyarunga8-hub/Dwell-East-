/**
 * Takes the platform snapshots: real pages from a local build, rendered in a browser and saved as JPEG.
 *
 * The server must be freshly started with an EMPTY in-memory store. Only sign-in accounts are created (never listings),
 * so every picture shows what a new, empty platform shows. A page that fails to load, shows an error or logs one is not
 * saved, and the script exits with an error.
 *
 * Pictures that already exist are kept, not retaken: each row of the index says when and from what source it was made.
 *
 *   node scripts/snapshots.mjs http://localhost:3100
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const BASE = process.argv[2] ?? 'http://localhost:3100';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = join(ROOT, 'documentation/platform-snapshots');
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

const health = await (await fetch(`${BASE}/api/health`)).json();
if (health.data.env !== 'test' || health.data.store !== 'memory') throw new Error('Refusing: this only runs against a local test build with the in-memory store.');
const before = await (await fetch(`${BASE}/api/v1/properties`)).json();
if (!before.ok || JSON.stringify(before.data).includes('DEV FIXTURE')) throw new Error('Refusing: this server holds test listings. Restart it first.');

// Identify the exact source, including work that is not committed yet.
const index = join(ROOT, '.git/snapshot-index');
rmSync(index, { force: true });
const env = { ...process.env, GIT_INDEX_FILE: index };
execFileSync('git', ['read-tree', 'HEAD'], { cwd: ROOT, env });
execFileSync('git', ['add', '-A', 'apps/web/src', 'packages'], { cwd: ROOT, env, stdio: 'ignore' });
const tree = (p) => execFileSync('git', ['write-tree', `--prefix=${p}/`], { cwd: ROOT, env, encoding: 'utf8' }).trim();
const source = { commit: git('rev-parse', 'HEAD'), web: tree('apps/web/src'), packages: tree('packages') };
rmSync(index, { force: true });
const committed = source.web === git('rev-parse', 'HEAD:apps/web/src') && source.packages === git('rev-parse', 'HEAD:packages');

const SIZES = { desktop: { width: 1440, height: 900 }, tablet: { width: 768, height: 1024 }, mobile: { width: 390, height: 844 } };
const S = (dir, name, as, path, screen, extra = {}) => ({ dir, name, as, path, screen, ...extra });
const SHOTS = [
  S('web/public-marketplace', 'home', null, '/', 'Home page with no listings yet'),
  S('web/public-marketplace', 'neighbourhoods', null, '/neighbourhoods', 'Neighbourhoods'),
  S('web/public-marketplace', 'for-agents', null, '/for-agents', 'Information for agents'),
  S('web/public-marketplace', 'support', null, '/support', 'Support'),
  S('web/public-marketplace', 'privacy', null, '/privacy', 'Privacy policy (draft)'),
  S('web/search-and-discovery', 'search-empty', null, '/properties', 'Search with no listings'),
  S('web/search-and-discovery', 'for-rent-empty', null, '/properties/for-rent', 'Homes to rent, none yet'),
  S('web/search-and-discovery', 'location-empty', null, '/properties/kilimani-nairobi', 'Kilimani, no listings', { optional: true }),
  S('web/customer-accounts', 'overview', 'dev-customer', '/account', 'Customer account overview'),
  S('web/customer-accounts', 'saved', 'dev-customer', '/account/saved', 'Saved homes and searches'),
  S('web/customer-accounts', 'viewings', 'dev-customer', '/account/viewings', 'Customer viewings'),
  S('web/customer-accounts', 'payments', 'dev-customer', '/account/payments', 'Customer payments'),
  S('web/customer-accounts', 'support', 'dev-customer', '/account/support', 'Customer support requests'),
  S('web/property-sourcing', 'owner-form', null, '/list-your-property', 'Owner enquiry form'),
  S('web/property-sourcing', 'pipeline-empty', 'dev-sourcing-manager', '/sourcing', 'Sourcing pipeline'),
  S('web/property-sourcing', 'report-empty', 'dev-sourcing-manager', '/sourcing/report', 'Sourcing report'),
  S('web/crm', 'agent-dashboard', 'dev-agent', '/agent', 'Agent dashboard'),
  S('web/crm', 'leads-empty', 'dev-agent', '/agent/leads', 'Leads'),
  S('web/crm', 'tasks-empty', 'dev-agent', '/agent/tasks', 'CRM tasks'),
  S('web/crm', 'viewings-empty', 'dev-agent', '/agent/viewings', 'Agent viewings'),
  S('web/crm', 'availability', 'dev-agent', '/agent/availability', 'Agent time off'),
  S('web/crm', 'performance-empty', 'dev-agent', '/agent/performance', 'Agent performance with nothing to measure'),
  S('web/crm', 'listings-empty', 'dev-agent', '/agent/listings', 'Agent listings'),
  S('web/cms', 'content-list', 'dev-super', '/admin/cms', 'CMS content list'),
  S('web/marketing', 'overview', 'dev-marketing-manager', '/marketing', 'Marketing command centre'),
  S('web/marketing', 'campaigns-empty', 'dev-marketing-manager', '/marketing/campaigns', 'Campaigns'),
  S('web/marketing', 'pipeline-empty', 'dev-marketing-manager', '/marketing/pipeline', 'Campaign pipeline'),
  S('web/marketing', 'calendar-month', 'dev-marketing-manager', '/marketing/calendar', 'Content calendar, month'),
  S('web/marketing', 'calendar-week', 'dev-marketing-manager', '/marketing/calendar', 'Content calendar, week', { act: (p) => p.getByRole('tab', { name: 'Week' }).click() }),
  S('web/marketing', 'calendar-day', 'dev-marketing-manager', '/marketing/calendar', 'Content calendar, day', { act: (p) => p.getByRole('tab', { name: 'Day' }).click() }),
  S('web/marketing', 'tasks-empty', 'dev-marketing-manager', '/marketing/tasks', 'Marketing tasks'),
  S('web/marketing', 'responsibilities-unstaffed', 'dev-marketing-manager', '/marketing/team', 'The 13 responsibilities, nobody assigned'),
  S('web/marketing', 'connections', 'dev-marketing-manager', '/marketing/connections', 'Platform connections, none connected'),
  S('web/marketing', 'results-empty', 'dev-marketing-manager', '/marketing/results', 'Results with no activity'),
  S('web/marketing', 'activity-empty', 'dev-marketing-manager', '/marketing/activity', 'Activity history'),
  S('web/administration', 'moderation-empty', 'dev-super', '/admin/moderation', 'Listing moderation'),
  S('web/administration', 'payments-empty', 'dev-super', '/admin/payments', 'Payments'),
  S('web/administration', 'support-empty', 'dev-super', '/admin/support', 'Support inbox'),
  S('web/administration', 'erasure-empty', 'dev-super', '/admin/erasure', 'Account erasure requests'),
  S('web/administration', 'automation-rules', 'dev-super', '/admin/automation', 'Automation rules'),
  S('web/administration', 'jobs-never-run', 'dev-super', '/admin/jobs', 'Scheduled jobs before any has run'),
  ...['desktop', 'tablet', 'mobile'].flatMap((size) => [
    S(`responsive/${size}`, 'home', null, '/', 'Home page', { size }),
    S(`responsive/${size}`, 'search', null, '/properties', 'Search', { size }),
    S(`responsive/${size}`, 'owner-form', null, '/list-your-property', 'Owner enquiry form', { size }),
    S(`responsive/${size}`, 'marketing-calendar', 'dev-marketing-manager', '/marketing/calendar', 'Content calendar', { size }),
    S(`responsive/${size}`, 'connections', 'dev-marketing-manager', '/marketing/connections', 'Platform connections', { size }),
    S(`responsive/${size}`, 'jobs', 'dev-super', '/admin/jobs', 'Scheduled jobs', { size }),
  ]),
  S('accessibility', 'keyboard-skip-link', null, '/', 'First Tab press shows the skip link', { view: true, act: (p) => p.keyboard.press('Tab') }),
  S('accessibility', 'keyboard-focus', null, '/properties', 'Visible keyboard focus', { view: true, act: async (p) => { for (let i = 0; i < 3; i++) await p.keyboard.press('Tab'); } }),
  S('accessibility', 'form-errors', null, '/list-your-property', 'Errors are written beside each field', { view: true, act: (p) => p.getByRole('button', { name: 'Send details' }).click() }),
  S('accessibility', 'dark-home', null, '/', 'Dark colours, home page', { dark: true }),
  S('accessibility', 'dark-marketing', 'dev-marketing-manager', '/marketing', 'Dark colours, command centre', { dark: true }),
  S('accessibility', 'text-200-percent', null, '/list-your-property', 'Page at 200% zoom', { size: 'zoom' }),
  S('workflows', 'campaign-1-form', 'dev-marketing', '/marketing/campaigns', 'Planning a campaign: the empty form', { view: true, act: (p) => p.getByRole('button', { name: 'New campaign' }).first().click() }),
  S('workflows', 'post-1-form', 'dev-marketing', '/marketing/calendar', 'Planning a post: the platform is truthfully shown as not connected', { view: true, act: (p) => p.getByRole('button', { name: 'Plan a post' }).first().click() }),
  S('workflows', 'jobs-run-by-hand', 'dev-super', '/admin/jobs', 'A job run by an administrator and recorded', { act: async (p) => { await p.getByRole('button', { name: 'Run now: Event outbox' }).click(); await p.getByRole('row', { name: /Event outbox Finished/ }).first().waitFor(); } }),
  S('workflows', 'automation-paused', 'dev-super', '/admin/automation', 'All automation paused by an administrator', { act: async (p) => { await p.getByRole('button', { name: 'Pause all' }).click(); await p.getByLabel('Why?').fill('Snapshot of the paused state'); await p.getByRole('dialog').getByRole('button', { name: 'Pause all' }).click(); await p.getByText('All automation is paused').waitFor(); } }),
  S('web/marketing', 'plan-90-days', 'dev-marketing-manager', '/marketing/plan', '90-day plan, month 1'),
  S('web/marketing', 'assistant-not-configured', 'dev-marketing-manager', '/marketing/assistant', 'AI assistant, truthfully not set up'),
  S('web/marketing', 'niches', 'dev-marketing-manager', '/marketing/niches', 'Niches and what is known about each'),
  S('web/marketing', 'niche-detail', 'dev-marketing-manager', '/marketing/niches', 'One niche, with labelled statements and sources', { act: async (p) => { await p.locator('main a[href^="/marketing/niches/"]').first().click(); await p.waitForURL(/niches\/./); await p.waitForLoadState('networkidle'); } }),
  S('web/marketing', 'brand-rules', 'dev-marketing-manager', '/marketing/brand', 'Brand rules'),
  S('web/marketing', 'images-empty', 'dev-marketing-manager', '/marketing/brand', 'Image library, empty', { act: (p) => p.getByRole('tab', { name: 'Images' }).click() }),
  S('web/marketing', 'calendar-list-empty', 'dev-marketing-manager', '/marketing/calendar', 'Content calendar, list', { act: (p) => p.getByRole('tab', { name: 'List' }).click() }),
  S('web/marketing', 'role-manual', 'dev-marketing-manager', '/marketing/team', 'Role manual for one responsibility', { view: true, act: (p) => p.locator('main details summary').first().click() }),
  S('web/marketing', 'results-by-niche-empty', 'dev-marketing-manager', '/marketing/results', 'Results by niche, source and response time, with no activity'),
  S('web/marketing', 'connections-states', 'dev-marketing-manager', '/marketing/connections', 'Connection state of every platform, none connected'),
  S('web/administration', 'automation-how-rules-run', 'dev-super', '/admin/automation', 'How every automation rule runs', { view: true, act: (p) => p.getByText('How every rule runs').click() }),
  S('web/administration', 'jobs-how-they-run', 'dev-super', '/admin/jobs', 'How every scheduled job runs', { view: true, act: (p) => p.getByText('How every job runs').click() }),
  ...['tablet', 'mobile'].flatMap((size) => [
    S(`responsive/${size}`, 'marketing-plan', 'dev-marketing-manager', '/marketing/plan', '90-day plan', { size }),
    S(`responsive/${size}`, 'assistant', 'dev-marketing-manager', '/marketing/assistant', 'AI assistant', { size }),
  ]),
  // These load the written plan into the local test calendar, so they come last.
  S('workflows', 'plan-1-load', 'dev-marketing-manager', '/marketing/plan', 'Loading month 1 of the plan: what will be added', { view: true, act: (p) => p.getByRole('button', { name: 'Load this month' }).click() }),
  S('workflows', 'plan-2-loaded', 'dev-marketing-manager', '/marketing/plan', 'Month 1 loaded as drafts', { data: 'Written plan, loaded as drafts', act: async (p) => { await p.getByRole('button', { name: 'Load this month' }).click(); await p.getByRole('button', { name: 'Add the drafts' }).click(); await p.getByText('Loaded into the calendar').waitFor(); } }),
  S('workflows', 'plan-3-calendar', 'dev-marketing-manager', '/marketing/calendar', 'The drafts in the calendar, none approved', { data: 'Written plan, loaded as drafts', act: async (p) => { await p.getByRole('button', { name: 'Next month' }).click(); await p.waitForLoadState('networkidle'); } }),
];
const existing = existsSync(join(OUT, 'evidence/index.json')) ? JSON.parse(readFileSync(join(OUT, 'evidence/index.json'), 'utf8')) : { rows: [] };

// Rows from before each one carried its own date and source get the ones they shared.
const rows = existing.rows.map((r) => ({ date: existing.date, source: existing.source, committed: existing.committed, data: 'Empty test build', ...r }));
const date = new Date().toISOString().slice(0, 10);
const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL || undefined });
await (await browser.newContext()).request.post(`${BASE}/api/dev/seed`); // accounts only
let added = 0;
const problems = [];
for (const s of SHOTS) {
  const size = s.size ?? 'desktop';
  const zoom = size === 'zoom';
  const file = `${s.dir}/${s.name}${size === 'desktop' || zoom || s.dir.startsWith('responsive') ? '' : `-${size}`}.jpg`;
  if (existsSync(join(OUT, file))) continue;
  const ctx = await browser.newContext({ baseURL: BASE, viewport: zoom ? { width: 720, height: 450 } : SIZES[size], deviceScaleFactor: zoom ? 2 : 1, colorScheme: s.dark ? 'dark' : 'light', reducedMotion: 'reduce', locale: 'en-KE', timezoneId: 'Africa/Nairobi' });
  if (s.as) await ctx.addInitScript((u) => window.localStorage.setItem('de_dev_uid', u), s.as);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  try {
    const res = await page.goto(s.path);
    if (res.status() !== 200) throw new Error(`HTTP ${res.status()}`);
    await page.getByRole('heading', { level: 1 }).first().waitFor();
    await page.waitForLoadState('networkidle');
    await s.act?.(page);
    await page.waitForTimeout(500);
    if (await page.locator('.skeleton').count()) throw new Error('still loading');
    if (/DEV FIXTURE|\.invalid|Something went wrong/.test(await page.locator('body').innerText())) throw new Error('shows test data or an error');
    if (errors.length) throw new Error(errors[0]);
    mkdirSync(dirname(join(OUT, file)), { recursive: true });
    const bytes = await page.screenshot({ type: 'jpeg', quality: 82, fullPage: !s.view });
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('not a JPEG');
    writeFileSync(join(OUT, file), bytes);
    rows.push({ file, platform: `Web, ${zoom ? 'desktop at 200%' : `${size} (${SIZES[size].width} px)`}`, area: s.dir, screen: s.screen, path: s.path, bytes: bytes.length, date, source, committed, data: s.data ?? 'Empty test build' }); added++;
  } catch (e) { if (!s.optional) problems.push(`${file}: ${e.message.split('\n')[0]}`); }
  await ctx.close();
}
await browser.close();
const pkg = JSON.parse(readFileSync(join(ROOT, 'node_modules/next/package.json'), 'utf8'));
writeFileSync(join(OUT, 'evidence/index.json'), JSON.stringify({ next: pkg.version, rows }, null, 2) + '\n');
console.log(`${added} added, ${rows.length} in total, ${problems.length} failed`); problems.forEach((p) => console.log('FAILED', p));
process.exitCode = problems.length ? 1 : 0;
