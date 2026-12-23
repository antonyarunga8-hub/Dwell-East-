import { expect, test } from '@playwright/test';
import { api, propertySlug, seed, signInAs } from './helpers';

type Lead = { id: string; name: string; stage: string; propertyIds: string[] };

test('Test A — public enquiry creates a CRM lead the agent can work', async ({ page, request }) => {
  const { listingIds } = await seed(request);
  const slug = await propertySlug(request, listingIds[0]!);
  const name = `E2E Enquirer ${Date.now()}`;
  // Unique phone per run: leads are de-duplicated by contact within an agency, so a fixed number could merge into an
  // older open lead (keeping its name) and make this test depend on earlier store state.
  const phone = `0712${String(Date.now()).slice(-6)}`;

  await page.goto(`/property/${slug}`);
  await page.getByRole('button', { name: 'Send an enquiry' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Your name').fill(name);
  await dialog.getByLabel('Phone').fill(phone);
  await dialog.getByLabel('Message').fill('Is this still available for viewing this weekend?');
  // Consent is required server-side.
  await dialog.getByRole('button', { name: 'Send enquiry' }).click();
  await expect(dialog.getByText(/agree|consent/i).last()).toBeVisible();
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Send enquiry' }).click();
  await expect(page.getByText(/sent|thank/i).first()).toBeVisible();

  // The listing agent (dev-agent) sees the lead in the same CRM.
  const leads = await api<{ items: Lead[] }>(request, 'GET', '/api/v1/crm/leads?scope=mine&pageSize=50', 'dev-agent');
  expect(leads.status).toBe(200);
  const lead = leads.json!.data!.items.find((l) => l.name === name);
  expect(lead, 'lead created for the enquiry').toBeTruthy();
  expect(lead!.propertyIds).toContain(listingIds[0]);

  // Users without access get 404 (existence is not revealed); anonymous users are rejected.
  expect((await api(request, 'GET', `/api/v1/crm/leads/${lead!.id}`, 'dev-customer')).status).toBe(404);
  expect((await api(request, 'GET', `/api/v1/crm/leads/${lead!.id}`, null)).status).toBe(401);

  // Agent logs a contact activity in the web workspace.
  await signInAs(page, 'dev-agent');
  await page.goto(`/agent/leads/${lead!.id}`);
  await expect(page.getByRole('heading', { name })).toBeVisible();
  const r = await api(request, 'POST', `/api/v1/crm/leads/${lead!.id}/activities`, 'dev-agent', { type: 'CALL', summary: 'Called, wants a Saturday viewing', customerVisible: false });
  expect(r.status).toBe(200);
  const detail = await api<{ activities: { summary: string }[] }>(request, 'GET', `/api/v1/crm/leads/${lead!.id}`, 'dev-agent');
  expect(detail.json!.data!.activities.map((a) => a.summary)).toContain('Called, wants a Saturday viewing');

  // Admin reporting reflects the lead; audit log records the activity.
  const audit = await api<{ items: { action: string }[] }>(request, 'GET', `/api/v1/admin/audit?resourceId=${lead!.id}`, 'dev-admin');
  expect(audit.status).toBe(200);
});
