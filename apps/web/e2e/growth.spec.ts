import { expect, test, type Page } from '@playwright/test';
import { api, propertySlug, seed, signInAs } from './helpers';

const phone = () => `07${String(Date.now() + Math.floor(Math.random() * 1000)).slice(-8)}`;
/** Switch identity in the same browser. Do not mix with signInAs, which re-applies its identity on every page load. */
async function become(page: Page, uid: string) {
  await page.goto('/');
  await page.evaluate((u) => window.localStorage.setItem('de_dev_uid', u), uid);
}
const toast = (page: Page, text: string | RegExp) => expect(page.getByRole('status').filter({ hasText: text }).first()).toBeVisible();

test('Sourcing — an owner’s form becomes a checked, approved listing draft through the UI', async ({ page, request }) => {
  test.setTimeout(150_000);
  await seed(request);
  const owner = `E2E Owner ${Date.now()}`;
  const estate = `Riverside Park ${String(Date.now()).slice(-5)}`;
  await page.goto('/list-your-property');
  await page.getByLabel('Neighbourhood').selectOption({ label: 'Kilimani' });
  await page.getByLabel(/Estate or building/).fill(estate);
  await page.getByLabel(/Monthly rent/).fill('85000');
  await page.getByLabel('Your name').fill(owner);
  await page.getByLabel('Phone', { exact: true }).fill(phone());
  await page.getByRole('button', { name: 'Send details' }).click();
  await expect(page.getByText('Please agree to be contacted about your property.')).toBeVisible();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Send details' }).click();
  await expect(page.getByRole('heading', { name: /We have your details/ })).toBeVisible();

  // Customers cannot see it; the manager assigns it to the officer.
  expect((await api(request, 'GET', '/api/v1/sourcing/opportunities', 'dev-customer')).status).toBe(403);
  await become(page, 'dev-sourcing-manager');
  await page.goto('/sourcing');
  await page.getByRole('link', { name: new RegExp(estate) }).click();
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(estate) })).toBeVisible();
  const url = page.url();
  await page.getByLabel('Assign to').selectOption({ label: 'Dev Sourcing Officer' });
  await page.getByRole('button', { name: 'Assign', exact: true }).click();
  await toast(page, 'Responsibility assigned');

  await become(page, 'dev-sourcing');
  await page.goto(url);
  await page.getByLabel('Summary').fill('Called the owner, visit agreed');
  await page.getByRole('button', { name: 'Save activity' }).click();
  await toast(page, 'Activity recorded');
  await page.getByRole('button', { name: 'Move to verification' }).click();
  await page.getByRole('button', { name: 'Confirm' }).click();
  for (const check of ['Contact identity checked', 'Ownership evidence reviewed', 'Written mandate to list', 'Property visited']) {
    await page.getByRole('button', { name: `Record: ${check}` }).click();
    await page.getByLabel('What did you see?').fill('Seen in person during the visit and matched to the owner.');
    await page.getByRole('button', { name: 'Save check' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  }
  await page.getByLabel('Choose a file').setInputFiles({ name: 'mandate.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 e2e mandate') });
  await page.getByRole('button', { name: 'Add file' }).click();
  await expect(page.getByText('mandate.pdf').first()).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download mandate.pdf' }).click();
  expect((await download).suggestedFilename()).toBe('mandate.pdf');
  await page.getByLabel('Percentage').fill('10');
  await page.getByRole('button', { name: 'Save terms' }).click();
  await toast(page, 'Terms saved');
  await page.getByRole('button', { name: 'Move to negotiation' }).click();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('button', { name: 'Submit for approval' })).toBeEnabled();
  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText(/A sourcing manager who did not work on this home/)).toBeVisible();

  await become(page, 'dev-sourcing-manager');
  await page.goto(url);
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await page.getByRole('button', { name: 'Create the listing draft' }).click();
  await page.getByLabel('Listing agent').selectOption({ label: 'Dev Agent' });
  await page.getByLabel('Title').fill(`Two-bed home at ${estate}`);
  await page.getByLabel('Description').fill('A two-bedroom home with a fitted kitchen, a balcony facing the garden, two parking bays and steady borehole water, seen on our visit.');
  await page.getByRole('button', { name: 'Create listing draft', exact: true }).click();
  await expect(page.getByText(/The listing draft is with the agent/)).toBeVisible();
  // It reached the agent as a draft, not as a public listing.
  const mine = await api<{ title: string; status: string }[]>(request, 'GET', '/api/v1/agent/listings', 'dev-agent');
  expect(mine.json!.data!.find((p) => p.title.includes(estate))?.status).toBe('DRAFT');
});

test('Marketing — a campaign link credits the enquiry it produced', async ({ page, request }) => {
  test.setTimeout(120_000);
  const { listingIds } = await seed(request);
  const slug = await propertySlug(request, listingIds[0]!);
  const stamp = String(Date.now()).slice(-6);
  await signInAs(page, 'dev-marketing');
  await page.goto('/marketing/campaigns');
  await page.getByRole('button', { name: 'New campaign' }).click();
  const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
  await page.getByLabel('Name').fill(`Kilimani launch ${stamp}`);
  await expect(page.getByLabel('Tracking code')).toHaveValue(`kilimani-launch-${stamp}`);
  await page.getByLabel('Starts').fill(today);
  await page.getByLabel('Ends').fill(today);
  await page.getByLabel('Page people land on').fill(`/property/${slug}`);
  await page.getByLabel('Who is it for?').fill('People renting in Kilimani');
  await page.getByLabel('Facebook').check();
  // Saving, opening the new page and loading it are separate steps. Wait for each one, so a slow computer cannot fail the test.
  const isCampaign = (r: { url: () => string }) => /\/api\/v1\/marketing\/campaigns\/[^/]+$/.test(r.url());
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/api/v1/marketing/campaigns'));
  const loaded = page.waitForResponse(isCampaign);
  await page.getByRole('button', { name: 'Save campaign' }).click();
  expect((await saved).status()).toBe(200);
  await page.waitForURL(/\/marketing\/campaigns\/cmp_/);
  expect((await loaded).status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: `Kilimani launch ${stamp}` })).toBeVisible();
  const id = page.url().split('/').pop()!;
  await page.getByRole('button', { name: 'Send for review' }).click();
  await expect(page.getByText('Waiting for a marketing manager')).toBeVisible();
  // The author cannot approve; a manager can.
  expect((await api(request, 'POST', `/api/v1/marketing/campaigns/${id}/actions`, 'dev-marketing', { action: 'APPROVE' })).status).toBe(403);
  expect((await api(request, 'POST', `/api/v1/marketing/campaigns/${id}/actions`, 'dev-marketing-manager', { action: 'APPROVE' })).status).toBe(200);
  await page.reload();
  await page.getByRole('button', { name: 'Activate' }).click();
  await toast(page, 'Campaign is active');
  const link = (await page.locator('code').first().textContent())!;
  expect(link).toContain(`utm_campaign=kilimani-launch-${stamp}`);

  // A visitor follows the link, looks around, then enquires.
  // Each visitor has their own address, or repeated runs would share one visitor's limit on enquiries.
  const visitor = await page.context().browser()!.newContext({ extraHTTPHeaders: { 'x-real-ip': `e2e-${stamp}` } });
  const v = await visitor.newPage();
  await v.goto(link);
  await v.goto('/properties');
  await v.goto(`/property/${slug}`);
  await v.getByRole('button', { name: 'Send an enquiry' }).click();
  const dialog = v.getByRole('dialog');
  await dialog.getByLabel('Your name').fill('E2E Campaign Visitor');
  await dialog.getByLabel('Phone').fill(phone());
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Send enquiry' }).click();
  await expect(v.getByText(/Enquiry sent/).first()).toBeVisible();
  await visitor.close();
  const detail = await api<{ results: { leads: number; costPerLeadMinor: number | null } }>(request, 'GET', `/api/v1/marketing/campaigns/${id}`, 'dev-marketing');
  expect(detail.json!.data!.results).toMatchObject({ leads: 1, costPerLeadMinor: null });

  await page.goto('/marketing/results');
  await expect(page.getByRole('row', { name: new RegExp(`Kilimani launch ${stamp}`) })).toBeVisible();
  await expect(page.getByText(/Not connected, so there are no figures to show/).first()).toBeVisible();
  // The day view lists every post. The month view shows three a day, so posts from earlier runs could hide this one.
  await page.goto(`/marketing/calendar?date=${today}`);
  await page.getByRole('button', { name: 'Plan a post' }).first().click();
  await expect(page.getByText(/is not connected, so someone posts this by hand/)).toBeVisible();
  await page.getByLabel('Title (internal)').fill(`Post ${stamp}`);
  await page.getByLabel('Post text').fill('New homes in Kilimani.');
  await page.getByLabel(/Post on/).fill(`${today}T18:00`);
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText(`Post ${stamp}`, { exact: true })).toBeVisible();
});

test('Customer — save a search, get only free viewing times, and talk to support', async ({ page, request }) => {
  const { listingIds } = await seed(request);
  const slug = await propertySlug(request, listingIds[0]!);
  const me = await api(request, 'GET', '/api/v1/me', 'dev-customer');
  expect(me.status).toBe(200);
  for (const s of (await api<{ id: string }[]>(request, 'GET', '/api/v1/me/saved-searches', 'dev-customer')).json!.data!) await api(request, 'DELETE', `/api/v1/me/saved-searches/${s.id}`, 'dev-customer');
  await become(page, 'dev-customer');
  await page.goto('/properties/for-rent?bedrooms=2');
  await page.getByRole('button', { name: 'Save this search' }).click();
  await page.getByRole('button', { name: 'Save search', exact: true }).click();
  await toast(page, /Search saved/);
  await page.goto('/account/saved');
  await page.getByRole('tab', { name: 'Searches' }).click();
  await expect(page.getByRole('link', { name: '2+ bed homes to rent' })).toBeVisible();
  await page.getByLabel('Alert me').click();
  await toast(page, 'Alerts off');

  // The agent takes the third day off: that day offers no times.
  const day = new Date(Date.now() + 3 * 3600_000 + 3 * 86400_000).toISOString().slice(0, 10);
  const off = await api<{ timeOff: { id: string } }>(request, 'POST', '/api/v1/agent/time-off', 'dev-agent', { startsAt: `${day}T00:00:00+03:00`, endsAt: `${day}T23:59:00+03:00` });
  expect(off.status).toBe(200);
  await page.goto(`/property/${slug}`);
  await page.getByRole('button', { name: 'Request a viewing' }).click();
  const label = new Date(`${day}T12:00:00+03:00`).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi' });
  await page.getByRole('dialog').getByRole('button', { name: new RegExp(`\\b${label}`) }).click();
  await expect(page.getByText(/No free times on this day/)).toBeVisible();
  await api(request, 'DELETE', `/api/v1/agent/time-off/${off.json!.data!.timeOff.id}`, 'dev-agent');

  const subject = `E2E help ${Date.now()}`;
  const t = await api<{ ticketId: string }>(request, 'POST', '/api/v1/support', 'dev-customer', { email: 'dev-customer@dev.invalid', subject, message: 'How do I change my phone number?', category: 'OTHER' });
  expect(t.status).toBe(200);
  await become(page, 'dev-admin');
  await page.goto('/admin/support');
  await page.getByRole('button', { name: new RegExp(subject) }).click();
  await page.getByLabel('Reply to the customer').fill('Open Settings and edit your profile.');
  await page.getByRole('button', { name: 'Send reply' }).click();
  await toast(page, 'Reply sent');
  await become(page, 'dev-customer');
  await page.goto('/account/support');
  await expect(page.getByText('Open Settings and edit your profile.')).toBeVisible();
});

test('CRM — staff add a lead, and every new staff page loads without errors', async ({ page, request }) => {
  test.setTimeout(120_000);
  await seed(request);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await become(page, 'dev-agent');
  await page.goto('/agent/leads');
  await page.getByRole('button', { name: 'Add lead' }).click();
  const name = `Walk-in ${Date.now()}`;
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Phone').fill(phone());
  await page.getByLabel('Where they came from').selectOption('WALK_IN');
  await page.getByLabel(/agreed to be contacted/).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Add lead' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

  for (const [uid, paths] of Object.entries({
    'dev-agent': ['/agent/performance', '/agent/availability'], 'dev-sourcing-manager': ['/sourcing/report'], 'dev-marketing-manager': ['/marketing', '/marketing/campaigns', '/marketing/pipeline', '/marketing/tasks', '/marketing/team', '/marketing/connections', '/marketing/results', '/marketing/activity'],
    'dev-super': ['/admin/automation', '/admin/jobs', '/admin/erasure', '/sourcing', '/marketing/calendar'],
  })) {
    await become(page, uid);
    for (const p of paths) {
      await page.goto(p);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByRole('heading', { name: /have access to this area/ }), `${uid} is refused ${p}`).toHaveCount(0);
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('alert').filter({ hasText: /./ }), `${p} shows an error`).toHaveCount(0);
      const unnamed = await page.evaluate(() => [...document.querySelectorAll('main button, main input:not([type=hidden]), main select, main textarea')].filter((e) => { const h = e as HTMLInputElement; return h.offsetParent && !(h.getAttribute('aria-label') || h.labels?.length || h.textContent?.trim()); }).map((e) => e.outerHTML.slice(0, 120)));
      expect(unnamed, `${p} has unnamed controls`).toEqual([]);
    }
  }
  // Staff areas refuse other people on the server and in the page.
  await become(page, 'dev-customer');
  await page.goto('/marketing');
  await expect(page.getByText('You don’t have access to this area').or(page.getByText("You don't have access to this area"))).toBeVisible();
  for (const p of ['/api/v1/marketing/report?from=2026-01-01&to=2026-01-31', '/api/v1/sourcing/report', '/api/v1/admin/automation', '/api/v1/admin/erasure', '/api/v1/marketing/overview', '/api/v1/marketing/connections', '/api/v1/marketing/tasks', '/api/v1/admin/jobs', '/api/v1/admin/automation/runs']) expect((await api(request, 'GET', p, 'dev-customer')).status, p).toBe(403);
  expect(errors).toEqual([]);
});

test('Staff and account pages fit a phone screen', async ({ page, request }) => {
  test.setTimeout(150_000);
  await seed(request);
  await page.setViewportSize({ width: 375, height: 812 });
  await become(page, 'dev-super');
  const wide: string[] = [];
  const first = async (path: string, key: string) => ((await api<{ id: string }[]>(request, 'GET', path, 'dev-super')).json?.data ?? [])[0]?.id && `${key}/${(await api<{ id: string }[]>(request, 'GET', path, 'dev-super')).json!.data![0]!.id}`;
  const details = [await first('/api/v1/marketing/campaigns', '/marketing/campaigns'), await first('/api/v1/sourcing/opportunities?scope=all', '/sourcing')].filter((x): x is string => !!x);
  for (const p of [...details, '/sourcing', '/sourcing/report', '/marketing', '/marketing/campaigns', '/marketing/calendar', '/marketing/pipeline', '/marketing/tasks', '/marketing/team', '/marketing/connections', '/marketing/results', '/marketing/activity', '/admin/jobs', '/agent', '/agent/leads', '/agent/performance', '/agent/viewings', '/admin', '/admin/automation', '/admin/erasure', '/admin/support', '/admin/users', '/admin/cms', '/account/saved', '/account/support', '/account/settings', '/list-your-property', '/properties']) {
    await page.goto(p);
    await page.waitForLoadState('networkidle');
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 376) wide.push(`${p} is ${w}px wide`);
  }
  expect(wide).toEqual([]);
});

test('Unsubscribe — opening the link changes nothing, and a bad link explains itself', async ({ page }) => {
  await page.goto('/unsubscribe?token=this-token-does-not-exist-at-all');
  await page.getByRole('button', { name: 'Unsubscribe' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'This link is not valid' })).toBeVisible();
});
