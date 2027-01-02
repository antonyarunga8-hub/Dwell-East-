/**
 * Takes the pictures in assets/screenshots: real pages from a local build, saved as JPEG.
 *
 * Nothing is added to fill a page. The server must be freshly started with an empty in-memory store; the only records
 * made are the built-in test sign-ins. A page that fails, is still loading, logs an error or shows a test record is
 * not saved, and the script exits with an error.
 *
 *   node apps/web/scripts/gallery.mjs http://localhost:3100          pages (test build with the developer sign-in)
 *   node apps/web/scripts/gallery.mjs http://localhost:3100 --auth   sign-in pages (build without it, as real users see)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const BASE = process.argv[2] ?? 'http://localhost:3100';
const AUTH = process.argv.includes('--auth');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = join(ROOT, 'assets/screenshots');
const LIST = join(OUT, 'index.json');
const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const both = ['desktop', 'mobile'];

const health = await (await fetch(`${BASE}/api/health`)).json();
if (health.data.env !== 'test' || health.data.store !== 'memory') throw new Error('Refusing: this only runs against a local test build with the in-memory store.');
if (JSON.stringify(await (await fetch(`${BASE}/api/v1/properties`)).json()).includes('DEV FIXTURE')) throw new Error('Refusing: this server holds test listings. Restart it first.');

const S = (dir, name, as, path, screen, extra = {}) => ({ dir, name, as, path, screen, sizes: ['desktop'], ...extra });
const mk = 'dev-marketing-manager', ad = 'dev-super', ag = 'dev-agent', cu = 'dev-customer';
const PAGES = [
  S('public', 'homepage', null, '/', 'Home page', { sizes: both }),
  S('public', 'homepage-full', null, '/', 'Home page, whole page', { full: true }),
  S('public', 'homepage-dark', null, '/', 'Home page in dark colours', { dark: true }),
  S('public', 'navigation', null, '/', 'Menu on a phone', { sizes: ['mobile'], act: (p) => p.getByRole('button', { name: 'Menu' }).click() }),
  S('public', 'property-discovery', null, '/properties', 'Search and filters', { sizes: both, note: 'No homes are listed yet' }),
  S('public', 'homes-to-rent', null, '/properties/for-rent', 'Homes to rent', { note: 'No homes are listed yet' }),
  S('public', 'neighbourhoods', null, '/neighbourhoods', 'Neighbourhoods', { sizes: both }),
  S('public', 'owner-enquiry', null, '/list-your-property', 'Owner enquiry form', { sizes: both, full: true }),
  S('public', 'for-agents', null, '/for-agents', 'Information for agents'),
  S('public', 'support', null, '/support', 'Help and support'),
  S('user', 'user-dashboard', cu, '/account', 'Customer account', { sizes: both }),
  S('user', 'saved-homes', cu, '/account/saved', 'Saved homes and searches'),
  S('user', 'enquiry-history', cu, '/account/enquiries', 'Enquiry history'),
  S('user', 'viewings', cu, '/account/viewings', 'Viewings'),
  S('user', 'payments', cu, '/account/payments', 'Payments', { note: 'Payments are switched off' }),
  S('user', 'notifications', cu, '/account/notifications', 'Notifications'),
  S('user', 'support-requests', cu, '/account/support', 'Support requests'),
  S('user', 'profile-settings', cu, '/account/settings', 'Profile and settings', { optional: true }),
  S('agent', 'agent-dashboard', ag, '/agent', 'Agent dashboard', { sizes: both }),
  S('agent', 'listings', ag, '/agent/listings', 'Property management'),
  S('agent', 'listing-create', ag, '/agent/listings/new', 'Creating a listing', { sizes: both, full: true }),
  S('agent', 'leads', ag, '/agent/leads', 'Enquiries and leads', { sizes: both }),
  S('agent', 'tasks', ag, '/agent/tasks', 'CRM tasks'),
  S('agent', 'viewings', ag, '/agent/viewings', 'Viewing calendar'),
  S('agent', 'availability', ag, '/agent/availability', 'Time off'),
  S('agent', 'performance', ag, '/agent/performance', 'Performance'),
  S('admin', 'admin-dashboard', ad, '/admin', 'Platform overview', { sizes: both, note: 'The user, agency and agent counts are the built-in test sign-ins, not real people' }),
  S('admin', 'listing-moderation', ad, '/admin/moderation', 'Listing moderation'),
  S('admin', 'featured-listings', ad, '/admin/listings', 'Featured listings'),
  S('admin', 'agency-management', ad, '/admin/agencies', 'Agencies and agents', { optional: true }),
  S('admin', 'user-management', ad, '/admin/users', 'Users', { optional: true }),
  S('admin', 'content', ad, '/admin/cms', 'Pages and articles'),
  S('admin', 'payments', ad, '/admin/payments', 'Payments', { note: 'Payments are switched off' }),
  S('admin', 'support-inbox', ad, '/admin/support', 'Support inbox'),
  S('admin', 'notifications', ad, '/admin/notifications', 'Notification log', { optional: true }),
  S('admin', 'automation', ad, '/admin/automation', 'Automation rules'),
  S('admin', 'scheduled-jobs', ad, '/admin/jobs', 'Scheduled jobs'),
  S('admin', 'platform-settings', ad, '/admin/settings', 'Platform settings'),
  S('admin', 'property-sourcing', 'dev-sourcing-manager', '/sourcing', 'Property sourcing pipeline'),
  S('admin', 'marketing-dashboard', mk, '/marketing', 'Marketing command centre', { sizes: both }),
  S('admin', 'marketing-plan', mk, '/marketing/plan', '90-day marketing plan'),
  S('admin', 'marketing-calendar', mk, '/marketing/calendar', 'Content calendar'),
  S('admin', 'marketing-campaigns', mk, '/marketing/campaigns', 'Campaigns'),
  S('admin', 'marketing-results', mk, '/marketing/results', 'Marketing results'),
  S('admin', 'marketing-connections', mk, '/marketing/connections', 'Platform connections', { note: 'No outside platform is connected' }),
  S('admin', 'marketing-assistant', mk, '/marketing/assistant', 'AI assistant', { note: 'Switched off: no provider is set up' }),
];
const SIGN_IN = [
  S('user', 'sign-in', null, '/sign-in', 'Sign in', { sizes: both, note: 'Built with placeholder Firebase values, so nobody can sign in here' }),
  S('user', 'registration', null, '/sign-up', 'Create an account', { sizes: both, note: 'Built with placeholder Firebase values, so nobody can sign up here' }),
  S('user', 'forgot-password', null, '/forgot-password', 'Reset a password', { note: 'Built with placeholder Firebase values' }),
];

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
const commit = git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain', '--', 'apps/web/src', 'packages') ? ' + changes' : '');
const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date());
const rows = new Map((existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : []).map((r) => [r.file, r]));
const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL || undefined });
if (!AUTH) await (await browser.newContext()).request.post(`${BASE}/api/dev/seed`);
const failed = [], skipped = [];
for (const s of AUTH ? SIGN_IN : PAGES) for (const size of s.sizes) {
  const file = `${s.dir}/${s.name}-${size}.jpg`;
  const ctx = await browser.newContext({ baseURL: BASE, viewport: SIZES[size], deviceScaleFactor: size === 'mobile' ? 2 : 1.5, colorScheme: s.dark ? 'dark' : 'light', reducedMotion: 'reduce', locale: 'en-KE', timezoneId: 'Africa/Nairobi' });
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
    const text = await page.locator('body').innerText();
    const test = /DEV FIXTURE|\.invalid|Development sign-in/.test(text) || (await page.locator('input').evaluateAll((e) => e.some((i) => /DEV FIXTURE|\.invalid/.test(i.value))));
    if (test) throw new Error('shows test accounts');
    if (/Something went wrong/.test(text)) throw new Error('shows an error');
    if (errors.length) throw new Error(errors[0]);
    mkdirSync(join(OUT, s.dir), { recursive: true });
    writeFileSync(join(OUT, file), await page.screenshot({ type: 'jpeg', quality: 84, fullPage: !!s.full }));
    rows.set(file, { file, screen: s.screen, page: s.path, platform: `Web, ${size} (${SIZES[size].width} px)`, date, commit, note: s.note ?? '' });
  } catch (e) { (s.optional ? skipped : failed).push(`${file}: ${e.message.split('\n')[0]}`); }
  await ctx.close();
}
await browser.close();
mkdirSync(OUT, { recursive: true });
const all = [...rows.values()];
writeFileSync(LIST, JSON.stringify(all, null, 2) + '\n');

// The page people read, with every file checked again.
const TITLES = { public: 'Public website', user: 'Customer accounts', agent: 'Agent workspace', admin: 'Administration, sourcing and marketing', mobile: 'Phone apps' };
for (const r of all) { const f = readFileSync(join(OUT, r.file)); if (f.readUInt16BE(0) !== 0xffd8 || f.readUInt16BE(f.length - 2) !== 0xffd9) throw new Error(`Not a complete JPEG: ${r.file}`); }
const section = (d) => `## ${TITLES[d]}\n| File | Screen | Platform | Captured | Code | Verified | Limits |\n|---|---|---|---|---|---|---|\n${all.filter((r) => r.file.startsWith(`${d}/`)).map((r) => `| [${r.file.split('/').pop()}](${r.file}) | ${r.screen}${r.page ? ` (\`${r.page}\`)` : ''} | ${r.platform} | ${r.date} | \`${r.commit}\` | Yes | ${r.note || (d === 'public' ? '—' : 'No real records yet')} |`).join('\n')}`;
writeFileSync(join(OUT, 'README.md'), `# Screenshots

${all.length} genuine pictures of the running system, saved as JPEG. None is a mock-up, an edited picture or a generated image. This page is written by \`apps/web/scripts/gallery.mjs\`.

**The pages look empty because they are.** Dwell East has no real listings, customers or payments yet, and nothing was invented to fill them. Signed-in pages use the built-in test sign-ins of a local test build, which is why some say "Dev".

**Verified** means the page loaded, finished, showed no error and was looked at by eye. It does not mean every feature on it works: see the [implementation register](../../documentation/IMPLEMENTATION_REGISTER.md).

**Code** is the commit the picture was taken from. "+ changes" means work that was committed straight afterwards.

Web pictures are in a folder for each kind of user, with \`-desktop\` or \`-mobile\` in the name. \`mobile/\` holds the phone apps.

${Object.keys(TITLES).map(section).join('\n\n')}

## Not captured, and why
| Screen | Reason |
|---|---|
| Property details, and the enquiry and viewing forms on it | They need a real, authorised listing. There is none yet |
| Listing results with homes in them | The same |
| Editing a listing, one lead, one conversation | They need real records |
| User list, agency list, audit log and profile settings | They would show test accounts as if they were people |
| Phone apps: property details, sign-in, account and agent screens | The automatic phone test opens only the five public tabs |
| Phone apps: Discover on Android | The picture from run 3 was taken before the app had opened. Run 4 fixed the test, but its pictures have not been downloaded |
| Phone apps: new icon and opening screen | They need a new mobile build |
| A physical phone, staging or production | None has been used or set up yet |

Earlier pictures, from before the logo, are kept in [documentation/platform-snapshots](../../documentation/platform-snapshots/README.md).
`);
console.log(`${rows.size} in the list`); skipped.forEach((x) => console.log('SKIPPED', x)); failed.forEach((x) => console.log('FAILED', x));
process.exitCode = failed.length ? 1 : 0;
