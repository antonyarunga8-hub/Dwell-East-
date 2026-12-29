import { expect, test, type Page } from '@playwright/test';
import { api, seed } from './helpers';

async function become(page: Page, uid: string) {
  await page.goto('/');
  await page.evaluate((u) => window.localStorage.setItem('de_dev_uid', u), uid);
}
const toast = (page: Page, text: string | RegExp) => expect(page.getByRole('status').filter({ hasText: text }).first()).toBeVisible();
const nairobi = (days: number) => new Date(Date.now() + 3 * 3600_000 + days * 86400_000).toISOString().slice(0, 10);

test('Marketing department — responsibilities, landing page, pipeline, tasks and calendar work through the UI', async ({ page, request }) => {
  test.setTimeout(180_000);
  await seed(request);
  const stamp = String(Date.now()).slice(-6);
  await become(page, 'dev-marketing-manager');

  await page.goto('/marketing/team');
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(13);
  await expect(page.getByRole('heading', { name: 'SEO Specialist' }).locator('..').getByText('Nobody assigned')).toBeVisible();
  await page.getByLabel('Assign Content Writer / Copywriter').selectOption({ label: 'Dev Marketing Specialist' });
  await toast(page, 'Responsibility updated');

  await become(page, 'dev-marketing');
  await page.goto('/marketing/campaigns');
  await page.getByRole('button', { name: 'New campaign' }).first().click();
  await page.getByLabel('Name').fill(`Landing ${stamp}`);
  await page.getByLabel('Type of campaign').selectOption('LOCATION_MARKETING');
  await page.getByLabel('Starts').fill(nairobi(0));
  await page.getByLabel('Ends').fill(nairobi(5));
  await page.getByLabel(/Make a new landing page/).check();
  await page.getByLabel('Who is it for?').fill('People moving to Kilimani');
  await page.getByLabel('Facebook').check();
  await page.getByRole('button', { name: 'Save campaign' }).click();
  await expect(page.getByRole('heading', { level: 1, name: `Landing ${stamp}` })).toBeVisible();
  const campaignUrl = page.url();
  await expect(page.getByText('The campaign cannot start until it is live')).toBeVisible();

  const record = page.getByLabel(/^Brief:/);
  await expect(page.getByRole('button', { name: 'Finish brief' })).toBeDisabled();
  await record.fill('Bring people looking in Kilimani to our listings.');
  await page.getByRole('button', { name: 'Finish brief' }).click();
  await toast(page, 'Brief finished');
  await expect(page.locator('[aria-current=step]')).toHaveText('Strategy');
  await page.getByRole('link', { name: 'edit and publish it' }).click();
  await expect(page).toHaveURL(/\/admin\/cms\//);

  // Automation gave the copywriter a task.
  await page.goto('/marketing/tasks');
  await page.getByRole('tab', { name: 'Mine' }).click();
  const task = page.getByRole('listitem').filter({ hasText: `Write the landing page for “Landing ${stamp}”` });
  await expect(task.getByText('added by automation')).toBeVisible();
  await task.getByRole('button', { name: 'Mark done' }).click();
  await toast(page, 'Task done');
  await expect(task).toHaveCount(0);

  // Plan, move and version a post.
  await page.goto(`/marketing/calendar?date=${nairobi(1)}`);
  await page.getByRole('button', { name: 'Plan a post' }).click();
  await page.getByLabel('Title (internal)').fill(`Tour ${stamp}`);
  await page.getByLabel('Post text').fill('See Kilimani this week.');
  await expect(page.getByLabel(/Post on/)).toHaveValue(`${nairobi(1)}T09:00`);
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText(`Tour ${stamp}`)).toBeVisible();
  await page.getByRole('button', { name: 'Version for another platform' }).click();
  await page.getByRole('dialog').getByLabel('Platform', { exact: true }).selectOption('LINKEDIN');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText(/LinkedIn.*platform version/)).toBeVisible();
  await page.getByLabel('Platform', { exact: true }).selectOption('LINKEDIN');
  await expect(page.getByText(`Tour ${stamp}`)).toHaveCount(1);
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await page.getByLabel(/New date and time/).fill(`${nairobi(3)}T10:00`);
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await toast(page, 'Post updated');
  await expect(page.getByText('No posts match these filters')).toBeVisible();
  await page.getByRole('tab', { name: 'Week' }).click();
  await expect(page.getByRole('heading', { level: 2 }).first()).toContainText('to');

  await page.goto('/marketing/connections');
  await expect(page.getByText('Not connected', { exact: true })).toHaveCount(9);
  await expect(page.getByText('Connected', { exact: true })).toHaveCount(0);
  await page.goto('/marketing/activity');
  await expect(page.getByText(`Landing ${stamp}`).first()).toBeVisible();
  await page.goto(campaignUrl);
  await page.getByText(/Stage history/).click();
  await expect(page.getByText('Bring people looking in Kilimani to our listings.')).toBeVisible();
});

test('Administration — automation can be paused, and jobs run and are recorded', async ({ page, request }) => {
  await seed(request);
  await become(page, 'dev-super');
  await page.goto('/admin/automation');
  await page.getByRole('button', { name: 'Pause all' }).click();
  await page.getByLabel('Why?').fill('Browser test');
  await page.getByRole('dialog').getByRole('button', { name: 'Pause all' }).click();
  await expect(page.getByText('All automation is paused')).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();
  await toast(page, 'Automation resumed');
  await page.getByRole('tab', { name: 'Run log' }).click();
  await expect(page.getByText(/Step 1 after/).first()).toBeVisible();

  await page.goto('/admin/jobs');
  await expect(page.getByRole('button', { name: /^Run now: / })).toHaveCount(10);
  await page.getByRole('button', { name: 'Run now: Event outbox' }).click();
  await toast(page, 'Event outbox finished');
  await expect(page.getByRole('row', { name: /Event outbox Finished/ }).first()).toBeVisible();
  // The scheduler route needs its secret.
  expect((await request.post('/api/cron/outbox')).status()).toBe(401);
  expect((await api(request, 'POST', '/api/v1/admin/jobs/outbox/run', 'dev-marketing-manager')).status).toBe(403);
});
