import { generateKeyPairSync } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_AUTOMATION_RULES, JOB_NAMES, type Actor, type AutomationExecution, type Campaign, type CampaignReport, type CmsDocument, type CrmTask, type JobRun, type JobState, type MarketingConsent, type MarketingPost, type MarketingTask, type Notification, type PublishAttempt } from '@dwell-east/domain';
import { loadServerEnv } from '@dwell-east/config';
import { campaignInputSchema, marketingTaskInputSchema, postInputSchema } from '@dwell-east/validation';
import { makeHarness, seedAgency, seedAgent, seedUser, validListing } from './harness';
import { createMarketingConnectors, PublishError, type PublishRequest } from '../integrations/marketing';
import { automationOverview, automationRuns, pauseAutomation, retryExecution } from '../services/automation-admin';
import { escalateOverdueLeads, submitEnquiry } from '../services/crm';
import { sweepOutbox } from '../services/events';
import { jobsHealth, jobsOverview, runJob, runJobByHand } from '../services/jobs';
import { actOnCampaign, actOnPost, completeEndedCampaigns, createCampaign, getCampaign, notifyDuePosts, postAttempts, savePost } from '../services/marketing';
import { actOnPipeline, assignResponsibility, createMarketingTask, getPipeline, listConnections, listMarketingTasks, listResponsibilities, marketingActivity, marketingOverview, platformInsights, testConnection, updateMarketingTask } from '../services/marketing-department';
import { changePropertyStatus, createProperty, moderateProperty } from '../services/properties';
import { updateProfile } from '../services/users';
import { COLLECTIONS } from '../store/types';

let h: ReturnType<typeof makeHarness>;
let admin: Actor, agent: Actor, marketer: Actor, manager: Actor, customer: Actor;
beforeEach(async () => {
  h = makeHarness();
  admin = await seedUser(h.ctx, 'admin', ['PLATFORM_ADMIN']);
  await seedAgency(h.ctx, 'agency1');
  agent = await seedAgent(h.ctx, 'ua', 'agentA', 'agency1');
  marketer = await seedUser(h.ctx, 'mkt', ['CUSTOMER', 'MARKETING_SPECIALIST']);
  manager = await seedUser(h.ctx, 'mmgr', ['CUSTOMER', 'MARKETING_MANAGER']);
  customer = await seedUser(h.ctx, 'cust', ['CUSTOMER']);
});
const inbox = async (uid: string) => (await h.store.query<Notification>(COLLECTIONS.notifications, { where: [['recipientUid', '==', uid], ['channel', '==', 'IN_APP']] })).map((n) => n.template);
const input = (over: object = {}) => campaignInputSchema.parse({ name: 'Test launch', code: 'test-launch', objective: 'LEAD_GENERATION', channels: ['FACEBOOK'], audience: 'Test audience', budget: 1000, startsOn: '2027-03-01', endsOn: '2027-03-10', landingPath: '/properties', type: 'RENTAL', ...over });
async function active(over: object = {}) {
  const c = await createCampaign(h.ctx, marketer, input(over));
  await actOnCampaign(h.ctx, marketer, c.id, { action: 'SUBMIT' });
  await actOnCampaign(h.ctx, manager, c.id, { action: 'APPROVE' });
  return actOnCampaign(h.ctx, marketer, c.id, { action: 'ACTIVATE' });
}
const listing = async () => { const p = await createProperty(h.ctx, agent, validListing); await changePropertyStatus(h.ctx, agent, p.id, 'PENDING_REVIEW'); return moderateProperty(h.ctx, admin, p.id, { decision: 'APPROVE', verification: 'UNCHANGED' }); };
/** Test double for a platform. It never leaves the test. */
function fakeFacebook(results: (Error | { id: string; url: string | null })[]) {
  const sent: PublishRequest[] = [];
  h.ctx.integrations.marketing.FACEBOOK = { test: async () => 'Test Page', publish: { platform: 'FACEBOOK', problem: () => null, send: async (r) => { sent.push(r); const x = results.shift(); if (!x) throw new Error('unexpected call'); if (x instanceof Error) throw x; return x; } } };
  return sent;
}
async function duePost(campaignId: string | null = null) {
  const p = await savePost(h.ctx, marketer, postInputSchema.parse({ campaignId, platform: 'FACEBOOK', title: 'Test post', text: 'Hello', linkPath: '/properties', scheduledFor: '2027-03-01T08:00:00Z', publishMode: 'AUTOMATIC' }));
  await actOnPost(h.ctx, marketer, p.id, { action: 'SUBMIT' });
  await actOnPost(h.ctx, manager, p.id, { action: 'APPROVE' });
  h.setNow('2027-03-01T08:01:00Z');
  return p.id;
}
const post = async (id: string) => (await h.store.get<MarketingPost>(COLLECTIONS.marketingPosts, id))!;

describe('Marketing responsibilities and tasks', () => {
  it('starts with all 13 unstaffed and routes work to real holders only', async () => {
    const rows = await listResponsibilities(h.ctx, marketer);
    expect(rows).toHaveLength(13);
    expect(rows.every((r) => r.people.length === 0)).toBe(true);
    await expect(assignResponsibility(h.ctx, marketer, 'COPYWRITER', ['mkt'])).rejects.toThrow(/permission/);
    await expect(assignResponsibility(h.ctx, manager, 'COPYWRITER', ['cust'])).rejects.toThrow(/marketing team/);
    await expect(assignResponsibility(h.ctx, manager, 'toString', ['mkt'])).rejects.toThrow(/not found/);
    const unowned = await createMarketingTask(h.ctx, manager, marketingTaskInputSchema.parse({ title: 'Test task', responsibility: 'COPYWRITER', dueAt: '2027-03-02T08:00:00Z' }));
    expect(unowned.assigneeUid).toBeNull();
    await assignResponsibility(h.ctx, manager, 'COPYWRITER', ['mkt']);
    const owned = await createMarketingTask(h.ctx, manager, marketingTaskInputSchema.parse({ title: 'Test task 2', responsibility: 'COPYWRITER', dueAt: '2027-03-02T08:00:00Z' }));
    expect(owned.assigneeUid).toBe('mkt');
    expect(await inbox('mkt')).toContain('marketing_task_assigned');
    const other = await seedUser(h.ctx, 'mkt2', ['CUSTOMER', 'MARKETING_SPECIALIST']);
    await expect(updateMarketingTask(h.ctx, other, owned.id, { status: 'DONE' })).rejects.toThrow(/responsible/);
    expect(await updateMarketingTask(h.ctx, marketer, owned.id, { status: 'DONE' })).toMatchObject({ status: 'DONE', completedAt: expect.any(String) });
    expect((await listMarketingTasks(h.ctx, marketer, true)).map((t) => t.id)).toEqual([unowned.id]);
    await expect(listMarketingTasks(h.ctx, customer, true)).rejects.toThrow(/permission/);
  });

  it('asks marketing to promote an approved listing, once', async () => {
    await listing();
    const [t, ...rest] = await h.store.query<MarketingTask>(COLLECTIONS.marketingTasks, {});
    expect(rest).toEqual([]);
    expect(t).toMatchObject({ title: `Decide how to promote “${validListing.title}”`, responsibility: 'CAMPAIGN_COORDINATOR', assigneeUid: null });
    expect(await inbox('mmgr')).toContain('marketing_task_assigned'); // nobody holds it, so a manager is told
    const [ev] = await h.store.query<{ id: string }>(COLLECTIONS.domainEvents, { where: [['type', '==', 'property.approved']] });
    await h.store.update(COLLECTIONS.domainEvents, ev!.id, { dispatched: false });
    await sweepOutbox(h.ctx);
    expect(await h.store.count(COLLECTIONS.marketingTasks)).toBe(1);
  });
});

describe('Campaign pipeline', () => {
  const finish = (id: string, stage: string, record = 'Test record for this stage') => actOnPipeline(h.ctx, marketer, id, { action: 'FINISH', stage: stage as 'BRIEF', record });
  it('moves through all ten stages only on evidence, and keeps every step', async () => {
    const c = await createCampaign(h.ctx, marketer, input());
    for (const s of ['BRIEF', 'STRATEGY', 'CONTENT_PLANNING']) await finish(c.id, s);
    await expect(finish(c.id, 'BRIEF')).rejects.toThrow(/moved on/);
    await expect(finish(c.id, 'CONTENT_CREATION')).rejects.toThrow(/at least one post/);
    const p = await savePost(h.ctx, marketer, postInputSchema.parse({ campaignId: c.id, platform: 'FACEBOOK', title: 'Test post', text: 'Hello', scheduledFor: '2027-03-01T08:00:00Z' }));
    await finish(c.id, 'CONTENT_CREATION');
    await expect(finish(c.id, 'REVIEW')).rejects.toThrow(/for review first/);
    await actOnCampaign(h.ctx, marketer, c.id, { action: 'SUBMIT' });
    await finish(c.id, 'REVIEW');
    await expect(finish(c.id, 'APPROVAL')).rejects.toThrow(/manager must approve/);
    await actOnCampaign(h.ctx, manager, c.id, { action: 'APPROVE' });
    await finish(c.id, 'APPROVAL');
    await expect(finish(c.id, 'SCHEDULING')).rejects.toThrow(/must be approved/);
    await actOnPost(h.ctx, marketer, p.id, { action: 'SUBMIT' });
    await actOnPost(h.ctx, manager, p.id, { action: 'APPROVE' });
    await finish(c.id, 'SCHEDULING');
    await expect(finish(c.id, 'PUBLISHING')).rejects.toThrow(/gone live/);
    await actOnCampaign(h.ctx, marketer, c.id, { action: 'ACTIVATE' });
    await actOnPost(h.ctx, marketer, p.id, { action: 'MARK_PUBLISHED', url: 'https://www.facebook.com/test/1' });
    await finish(c.id, 'PUBLISHING');
    await actOnPipeline(h.ctx, marketer, c.id, { action: 'SEND_BACK', stage: 'MEASUREMENT', toStage: 'PUBLISHING', record: 'One post missing' });
    await finish(c.id, 'PUBLISHING');
    await finish(c.id, 'MEASUREMENT');
    await expect(finish(c.id, 'OPTIMIZATION')).rejects.toThrow(/Complete the campaign/);
    await actOnCampaign(h.ctx, marketer, c.id, { action: 'COMPLETE' });
    const done = await finish(c.id, 'OPTIMIZATION');
    expect(done).toMatchObject({ done: true, blocker: null });
    expect(done.history).toHaveLength(12);
    expect(done.reports).toHaveLength(1);
    expect((await marketingActivity(h.ctx, manager)).some((a) => a.action === 'campaign.stage_finished' && a.name === 'Test launch')).toBe(true);
    await expect(getPipeline(h.ctx, customer, c.id)).rejects.toThrow(/permission/);
  });

  it('prepares an empty landing page for a new campaign and will not start until it is live', async () => {
    const c = await createCampaign(h.ctx, marketer, input({ createLandingPage: true }));
    expect(c).toMatchObject({ landingPath: '/campaign-test-launch', landingPageId: expect.any(String) });
    expect(await h.store.get<CmsDocument>(COLLECTIONS.cmsDocuments, c.landingPageId!)).toMatchObject({ type: 'LANDING_PAGE', status: 'DRAFT', slug: 'campaign-test-launch' });
    await actOnCampaign(h.ctx, marketer, c.id, { action: 'SUBMIT' });
    await actOnCampaign(h.ctx, manager, c.id, { action: 'APPROVE' });
    await expect(actOnCampaign(h.ctx, marketer, c.id, { action: 'ACTIVATE' })).rejects.toThrow(/landing page first/);
    expect((await createCampaign(h.ctx, marketer, input({ code: 'no-page' }))).landingPageId).toBeNull();
  });

  it('completes campaigns after their last day, saves a report of recorded figures and asks for a review', async () => {
    const c = await active();
    h.setNow('2027-03-10T20:00:00Z'); // still the 10th in Nairobi
    expect(await completeEndedCampaigns(h.ctx)).toBe(0);
    h.setNow('2027-03-10T21:30:00Z');
    expect(await completeEndedCampaigns(h.ctx)).toBe(1);
    expect(await completeEndedCampaigns(h.ctx)).toBe(0);
    expect((await getCampaign(h.ctx, manager, c.id)).campaign.status).toBe('COMPLETED');
    const reports = await h.store.query<CampaignReport>(COLLECTIONS.campaignReports, {});
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ postsPublished: 0, figures: { leads: 0, costPerLeadMinor: null } });
    expect((await listMarketingTasks(h.ctx, manager, true)).map((t) => t.responsibility)).toEqual(['MARKETING_ANALYST']);
  });
});

describe('Publishing', () => {
  it('refuses automatic publishing when nothing is connected', async () => {
    await expect(savePost(h.ctx, marketer, postInputSchema.parse({ platform: 'FACEBOOK', title: 'Test post', text: 'Hello', scheduledFor: '2027-03-01T08:00:00Z', publishMode: 'AUTOMATIC' }))).rejects.toThrow(/No account is connected/);
  });
  it('publishes a due post once and records the proof', async () => {
    const sent = fakeFacebook([{ id: '1_2', url: 'https://www.facebook.com/1_2' }]);
    const c = await active();
    const id = await duePost(c.id);
    expect(await inbox('mkt')).toContain('marketing_post_scheduled');
    expect(await notifyDuePosts(h.ctx)).toBe(1);
    expect(await notifyDuePosts(h.ctx)).toBe(0);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.link).toContain('utm_campaign=test-launch');
    expect(await post(id)).toMatchObject({ status: 'PUBLISHED', publishedUrl: 'https://www.facebook.com/1_2' });
    expect(await postAttempts(h.ctx, marketer, id)).toMatchObject([{ mode: 'AUTOMATIC', outcome: 'PUBLISHED' }]);
  });
  it('holds a post while its campaign is paused', async () => {
    fakeFacebook([]);
    const c = await active();
    const id = await duePost(c.id);
    await actOnCampaign(h.ctx, marketer, c.id, { action: 'PAUSE' });
    expect(await notifyDuePosts(h.ctx)).toBe(0);
    expect((await post(id)).status).toBe('APPROVED');
  });
  it('tries a rejected post three times, then fails it and tells people', async () => {
    const no = () => new PublishError('400: bad image', false);
    const sent = fakeFacebook([no(), no(), no()]);
    const id = await duePost();
    await notifyDuePosts(h.ctx);
    expect(await post(id)).toMatchObject({ status: 'APPROVED', attempts: 1, nextAttemptAt: '2027-03-01T08:06:00.000Z' });
    await notifyDuePosts(h.ctx);
    expect(sent).toHaveLength(1); // not before the next attempt is due
    h.advance(6 * 60_000); await notifyDuePosts(h.ctx);
    h.advance(11 * 60_000); await notifyDuePosts(h.ctx);
    expect(await post(id)).toMatchObject({ status: 'FAILED', attempts: 3, reviewNote: '400: bad image' });
    expect(await inbox('mkt')).toContain('marketing_post_failed');
    expect(await inbox('mmgr')).toContain('marketing_post_failed');
    await actOnPost(h.ctx, marketer, id, { action: 'RETRY' });
    expect(await post(id)).toMatchObject({ status: 'APPROVED', attempts: 0 });
  });
  it('never resends when the result is unclear', async () => {
    const sent = fakeFacebook([new PublishError('No answer from the platform', 'unknown')]);
    const id = await duePost();
    await notifyDuePosts(h.ctx);
    h.advance(3600_000); await notifyDuePosts(h.ctx);
    expect(sent).toHaveLength(1);
    const p = await post(id);
    expect(p.status).toBe('FAILED');
    expect(p.reviewNote).toMatch(/may have been published/);
    expect((await h.store.query<PublishAttempt>(COLLECTIONS.publishAttempts, {}))[0]!.outcome).toBe('UNKNOWN');
    expect(await actOnPost(h.ctx, marketer, id, { action: 'MARK_PUBLISHED', url: 'https://www.facebook.com/x/1' })).toMatchObject({ status: 'PUBLISHED' });
  });
  it('treats a post left half-published by a crash as unclear', async () => {
    fakeFacebook([]);
    const id = await duePost();
    await h.store.update(COLLECTIONS.marketingPosts, id, { status: 'PUBLISHING', attempts: 1, updatedAt: h.ctx.now().toISOString() });
    await expect(actOnPost(h.ctx, marketer, id, { action: 'CANCEL' })).rejects.toThrow(/being published/);
    expect(await notifyDuePosts(h.ctx)).toBe(0);
    h.advance(16 * 60_000);
    await notifyDuePosts(h.ctx);
    expect((await post(id)).status).toBe('FAILED');
  });
  it('moves a post to a future time only', async () => {
    const p = await savePost(h.ctx, marketer, postInputSchema.parse({ platform: 'X', title: 'Test post', text: 'Hello', scheduledFor: '2027-03-01T08:00:00Z' }));
    await expect(actOnPost(h.ctx, marketer, p.id, { action: 'RESCHEDULE', scheduledFor: '2027-02-01T08:00:00Z' })).rejects.toThrow(/future/);
    expect(await actOnPost(h.ctx, marketer, p.id, { action: 'RESCHEDULE', scheduledFor: '2027-03-05T11:00:00+03:00' })).toMatchObject({ scheduledFor: '2027-03-05T08:00:00.000Z', status: 'DRAFT' });
  });
});

describe('Connections', () => {
  it('shows an empty deployment as not connected and gives no figures', async () => {
    const rows = await listConnections(h.ctx, marketer);
    expect(rows).toHaveLength(10);
    expect(rows.filter((r) => r.state !== 'NOT_CONNECTED').map((r) => [r.id, r.state])).toEqual([['TIKTOK', 'BY_HAND']]);
    expect(rows.find((r) => r.id === 'FACEBOOK')!.missing).toEqual(['META_PAGE_ID', 'META_PAGE_ACCESS_TOKEN']);
    expect((await platformInsights(h.ctx, marketer, { from: '2027-02-01', to: '2027-03-01' })).every((r) => !r.connected && r.figures === null)).toBe(true);
    await expect(testConnection(h.ctx, manager, 'FACEBOOK')).rejects.toThrow(/not set up/);
  });
  it('is connected only after a real answer, and says when it stops working', async () => {
    fakeFacebook([]);
    const state = async () => (await listConnections(h.ctx, manager)).find((r) => r.id === 'FACEBOOK')!.state;
    expect(await state()).toBe('NOT_TESTED');
    await expect(testConnection(h.ctx, marketer, 'FACEBOOK')).rejects.toThrow(/permission/);
    await testConnection(h.ctx, manager, 'FACEBOOK');
    expect(await state()).toBe('CONNECTED');
    h.ctx.integrations.marketing.FACEBOOK!.test = async () => { throw new Error('401: token expired'); };
    expect(await testConnection(h.ctx, manager, 'FACEBOOK')).toMatchObject({ ok: false, error: '401: token expired' });
    expect(await state()).toBe('EXPIRED');
    delete h.ctx.integrations.marketing.FACEBOOK;
    expect(await state()).toBe('NOT_CONNECTED');
  });

  const env = (o: Record<string, string>) => loadServerEnv({ APP_ENV: 'test', DATA_STORE: 'memory', ...o });
  type Call = { url: string; init: RequestInit };
  function recorder(answers: (Response | Error)[]) {
    const calls: Call[] = [];
    const f = (async (url: string, init: RequestInit) => { calls.push({ url, init }); const a = answers.shift(); if (!a) throw new Error('unexpected call'); if (a instanceof Error) throw a; return a; }) as unknown as typeof fetch;
    return { calls, f };
  }
  const json = (o: object, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(o), { status, headers });
  const jpeg = { id: 'm', url: 'https://img.test/a.jpg', alt: 'Test', mimeType: 'image/jpeg' };

  it('builds a connector only when all its settings are present', () => {
    expect(createMarketingConnectors(env({}))).toEqual({});
    expect(createMarketingConnectors(env({ META_PAGE_ID: '1' }))).toEqual({});
    expect(Object.keys(createMarketingConnectors(env({ META_PAGE_ID: '1', META_PAGE_ACCESS_TOKEN: 't', LINKEDIN_ORGANIZATION_ID: '2' })))).toEqual(['FACEBOOK']);
  });
  it('sends Meta requests as documented, with the token in a header', async () => {
    const { calls, f } = recorder([json({ id: '1_9' }), json({ id: 'box' }), json({ status_code: 'IN_PROGRESS' }), json({ status_code: 'FINISHED' }), json({ id: 'ig9' }), json({ permalink: 'https://www.instagram.com/p/x/' })]);
    const c = createMarketingConnectors(env({ META_PAGE_ID: '1', META_PAGE_ACCESS_TOKEN: 'secret-token', META_INSTAGRAM_ACCOUNT_ID: '5' }), f, async () => undefined);
    expect(await c.FACEBOOK!.publish!.send({ title: 'T', text: 'Hi', link: 'https://x.test/a', assets: [] })).toEqual({ id: '1_9', url: 'https://www.facebook.com/1_9' });
    expect(calls[0]!.url).toBe('https://graph.facebook.com/v27.0/1/feed');
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({ message: 'Hi', link: 'https://x.test/a' });
    expect(await c.INSTAGRAM!.publish!.send({ title: 'T', text: 'Hi', link: null, assets: [jpeg] })).toEqual({ id: 'ig9', url: 'https://www.instagram.com/p/x/' });
    expect(calls.some((x) => x.url.includes('secret-token'))).toBe(false);
    expect(c.INSTAGRAM!.publish!.problem({ assets: [{ ...jpeg, mimeType: 'image/png' }] })).toMatch(/JPEG/);
    expect(c.INSTAGRAM!.publish!.problem({ assets: [] })).toMatch(/exactly one/);
  });
  it('tells a refusal apart from an unclear result', async () => {
    const make = (a: (Response | Error)[]) => createMarketingConnectors(env({ META_PAGE_ID: '1', META_PAGE_ACCESS_TOKEN: 't', META_INSTAGRAM_ACCOUNT_ID: '5' }), recorder(a).f, async () => undefined);
    const r = { title: 'T', text: 'Hi', link: null, assets: [] };
    await expect(make([json({ error: { message: 'Bad token' } }, 400)]).FACEBOOK!.publish!.send(r)).rejects.toMatchObject({ sent: false, message: '400: Bad token' });
    await expect(make([json({}, 502)]).FACEBOOK!.publish!.send(r)).rejects.toMatchObject({ sent: 'unknown' });
    await expect(make([new Error('timeout')]).FACEBOOK!.publish!.send(r)).rejects.toMatchObject({ sent: 'unknown' });
    // Instagram: nothing is public until the last call, so an earlier timeout is safe to repeat.
    await expect(make([new Error('timeout')]).INSTAGRAM!.publish!.send({ ...r, assets: [jpeg] })).rejects.toMatchObject({ sent: false });
  });
  it('escapes LinkedIn markup and reads the post id from the header', async () => {
    const { calls, f } = recorder([json({}, 201, { 'x-restli-id': 'urn:li:share:7' })]);
    const c = createMarketingConnectors(env({ LINKEDIN_ORGANIZATION_ID: '2', LINKEDIN_ACCESS_TOKEN: 't' }), f);
    expect((await c.LINKEDIN!.publish!.send({ title: 'T', text: 'New (2 bed) #Nairobi', link: null, assets: [] })).url).toBe('https://www.linkedin.com/feed/update/urn:li:share:7');
    expect(JSON.parse(calls[0]!.init.body as string)).toMatchObject({ author: 'urn:li:organization:2', commentary: 'New \\(2 bed\\) #Nairobi', lifecycleState: 'PUBLISHED' });
  });
  it('reads Google figures and reports failure instead of zeros', async () => {
    const key = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    const settings = env({ GA4_PROPERTY_ID: '9', GOOGLE_REPORTING_CLIENT_EMAIL: 'sa@test.invalid', GOOGLE_REPORTING_PRIVATE_KEY: key.replace(/\n/g, '\\n') });
    const good = recorder([json({ access_token: 'a' }), json({ rows: [{ metricValues: [{ value: '3' }, { value: '4' }, { value: '10' }] }] })]);
    expect(await createMarketingConnectors(settings, good.f).GOOGLE_ANALYTICS!.insights!('2027-02-01', '2027-02-28')).toEqual({ Visitors: 3, Visits: 4, 'Pages viewed': 10 });
    h.ctx.integrations.marketing = createMarketingConnectors(settings, recorder([json({ error: 'invalid_grant' }, 400)]).f);
    expect((await platformInsights(h.ctx, manager, { from: '2027-02-01', to: '2027-02-28' }))[0]).toMatchObject({ connected: true, figures: null, error: expect.stringMatching(/invalid_grant/) });
  });
});

describe('Automation controls', () => {
  it('gives every rule a notification text of its own', async () => {
    const { renderTemplate } = await import('../services/notifications');
    const fallback = renderTemplate('nothing', { lead: null, viewing: null, payment: null, property: null }).title;
    for (const r of DEFAULT_AUTOMATION_RULES) for (const a of r.actions) if (a.type === 'notify') expect(renderTemplate(a.template, { lead: null, viewing: null, payment: null, property: null }).title, r.id).not.toBe(fallback);
  });
  it('holds events while paused and runs them after resuming', async () => {
    await expect(pauseAutomation(h.ctx, manager, { paused: true, reason: 'Test' })).rejects.toThrow(/permission/);
    await pauseAutomation(h.ctx, admin, { paused: true, reason: 'Test pause' });
    await listing();
    expect(await sweepOutbox(h.ctx)).toBe(0);
    expect(await h.store.count(COLLECTIONS.marketingTasks)).toBe(0);
    expect((await automationOverview(h.ctx, admin)).waiting).toBeGreaterThan(0);
    await pauseAutomation(h.ctx, admin, { paused: false, reason: null });
    expect(await sweepOutbox(h.ctx)).toBeGreaterThan(0);
    expect(await h.store.count(COLLECTIONS.marketingTasks)).toBe(1);
  });
  it('logs runs and lets an administrator retry a failed step', async () => {
    // A page already at the campaign's address makes the landing page step fail for a real reason.
    await h.store.set(COLLECTIONS.cmsDocuments, 'cms_x', { id: 'cms_x', type: 'PAGE', slug: 'campaign-test-launch', status: 'DRAFT' });
    const c = await createCampaign(h.ctx, marketer, input({ createLandingPage: true }));
    for (let i = 0; i < 3; i++) await sweepOutbox(h.ctx);
    const [failed] = await automationRuns(h.ctx, admin, { status: 'FAILED' });
    expect(failed).toMatchObject({ ruleId: 'rule_campaign_landing_page', attempts: 3, trigger: 'marketing.campaign_created', subject: { kind: 'campaign', id: c.id } });
    await h.store.delete(COLLECTIONS.cmsDocuments, 'cms_x');
    expect(await retryExecution(h.ctx, admin, failed!.id)).toMatchObject({ status: 'SUCCEEDED' });
    expect((await h.store.get<Campaign>(COLLECTIONS.campaigns, c.id))!.landingPageId).toBeTruthy();
    expect((await h.store.query<AutomationExecution>(COLLECTIONS.automationExecutions, { where: [['ruleId', '==', 'rule_campaign_landing_page']] })).every((x) => x.status === 'SUCCEEDED')).toBe(true);
  });
  it('reminds the agent about an unanswered lead', async () => {
    const p = await listing();
    await submitEnquiry(h.ctx, null, { propertyId: p.id, name: 'Test Lead', phone: '254733000001', message: 'Is this available?', consentToContact: true, source: 'WEB_ENQUIRY' });
    h.advance(2 * 3600_000);
    expect(await escalateOverdueLeads(h.ctx)).toBe(1);
    expect(await inbox('ua')).toContain('lead_follow_up');
    expect(await h.store.count(COLLECTIONS.crmTasks, [['type', '==', 'FOLLOW_UP_CALL']])).toBe((await h.store.query<CrmTask>(COLLECTIONS.crmTasks, {})).length);
  });
  it('keeps a record of each change of marketing consent', async () => {
    await updateProfile(h.ctx, customer, { notificationPreferences: { marketing: true } });
    await updateProfile(h.ctx, customer, { displayName: 'Test Customer' });
    h.advance(1000);
    await updateProfile(h.ctx, customer, { notificationPreferences: { marketing: false } });
    expect((await h.store.query<MarketingConsent>(COLLECTIONS.marketingConsents, { orderBy: [['at', 'asc']] })).map((c) => [c.granted, c.source])).toEqual([[true, 'SETTINGS'], [false, 'SETTINGS']]);
    expect((await inbox('cust')).filter((t) => t === 'marketing_consent_changed')).toHaveLength(2);
  });
});

describe('Scheduled jobs', () => {
  it('runs every job against an empty system and finds nothing to do', async () => {
    for (const j of JOB_NAMES) expect(await runJob(h.ctx, j), j).toMatchObject({ ok: true, skipped: false, processed: 0 });
    expect((await jobsHealth(h.ctx)).every((j) => j.health === 'HEALTHY')).toBe(true);
    expect(await h.store.count(COLLECTIONS.jobRuns)).toBe(0); // quiet runs are not logged
  });
  it('refuses to run the same job twice at once, and recovers from a crash', async () => {
    let inner: unknown;
    await runJob(h.ctx, 'search-alerts', undefined, async () => { inner = await runJob(h.ctx, 'search-alerts'); return 1; });
    expect(inner).toMatchObject({ skipped: true });
    await h.store.update(COLLECTIONS.jobStates, 'search-alerts', { leaseUntil: new Date(h.ctx.now().getTime() + 600_000).toISOString() });
    expect((await runJob(h.ctx, 'search-alerts')).skipped).toBe(true);
    h.advance(601_000);
    expect((await runJob(h.ctx, 'search-alerts')).skipped).toBe(false);
  });
  it('records failures and alerts once per incident', async () => {
    const boom = async () => { throw new Error('test outage'); };
    const alerts = async () => (await inbox('admin')).filter((t) => t === 'job_failed').length;
    expect(await runJob(h.ctx, 'payment-sweep', undefined, boom)).toMatchObject({ ok: false, error: 'test outage' });
    await runJob(h.ctx, 'payment-sweep', undefined, boom);
    expect(await alerts()).toBe(1);
    expect((await jobsHealth(h.ctx)).find((j) => j.id === 'payment-sweep')).toMatchObject({ health: 'FAILING', state: { consecutiveFailures: 2, lastError: 'test outage' } });
    await runJob(h.ctx, 'payment-sweep');
    await runJob(h.ctx, 'payment-sweep', undefined, boom);
    expect(await alerts()).toBe(2);
  });
  it('notices when another job has stopped, and clears old records', async () => {
    await h.store.set<JobRun>(COLLECTIONS.jobRuns, 'old', { id: 'old', job: 'outbox', trigger: 'SCHEDULE', startedBy: 'scheduler', startedAt: '2027-01-01T00:00:00.000Z', finishedAt: '2027-01-01T00:00:00.000Z', ok: true, processed: 1, error: null });
    for (const j of JOB_NAMES) await runJob(h.ctx, j);
    expect(await h.store.get(COLLECTIONS.jobRuns, 'old')).toBeNull();
    h.advance(31 * 60_000);
    for (const j of JOB_NAMES) if (j !== 'viewing-reminders' && j !== 'outbox') await runJob(h.ctx, j);
    await runJob(h.ctx, 'outbox');
    await runJob(h.ctx, 'outbox');
    expect((await inbox('admin')).filter((t) => t === 'job_failed')).toHaveLength(1);
    expect((await h.store.get<JobState>(COLLECTIONS.jobStates, 'viewing-reminders'))!.alertedAt).toBeTruthy();
  });
  it('lets administrators, and nobody else, run a job by hand', async () => {
    await expect(runJobByHand(h.ctx, manager, 'outbox')).rejects.toThrow(/permission/);
    await expect(runJobByHand(h.ctx, admin, 'constructor')).rejects.toThrow(/not found/);
    await runJobByHand(h.ctx, admin, 'outbox');
    expect((await jobsOverview(h.ctx, admin)).runs).toMatchObject([{ job: 'outbox', trigger: 'MANUAL', startedBy: 'admin', ok: true }]);
  });
});

it('shows an empty command centre as empty', async () => {
  const o = await marketingOverview(h.ctx, manager);
  expect(o).toMatchObject({ approvals: [], upcoming: [], overdue: [], failed: [], budgets: [], activity: [], tasks: { open: 0, mine: 0, overdue: 0, unassigned: 0 }, unstaffed: 13, responsibilities: 13 });
  expect(o.stages).toHaveLength(10);
  expect(o.stages.every((s) => s.campaigns.length === 0)).toBe(true);
});

describe('No test data outside tests', () => {
  it('allows fixtures only in the memory store of a development or test deployment', async () => {
    const { fixturesAllowed } = await import('../dev-fixtures');
    const on = { ...h.ctx, env: { ...h.ctx.env, DEV_AUTH_ENABLED: true } };
    expect(fixturesAllowed(on)).toBe(true);
    for (const APP_ENV of ['staging', 'production'] as const) expect(fixturesAllowed({ ...on, env: { ...on.env, APP_ENV } })).toBe(false);
    expect(fixturesAllowed({ ...on, store: { ...h.store, kind: 'firestore' } as unknown as typeof h.store })).toBe(false);
    expect(fixturesAllowed({ ...on, env: { ...on.env, DEV_AUTH_ENABLED: false } })).toBe(false);
  });
  it('never shares cached pages between databases, environments or test runs', async () => {
    const { cacheScope } = await import('../cache-scope');
    const live = { DATA_STORE: 'firestore', APP_ENV: 'production', FIREBASE_PROJECT_ID: 'p' };
    expect(cacheScope(live, 'a')).toBe(cacheScope(live, 'b')); // servers of one deployment share it
    const scopes = [cacheScope(live), cacheScope({ ...live, APP_ENV: 'staging' }), cacheScope({ ...live, FIREBASE_PROJECT_ID: 'q' }), cacheScope({}, 'a'), cacheScope({}, 'b')];
    expect(new Set(scopes).size).toBe(5);
  });
  it('keeps text readable: every text colour meets 4.5:1 on every surface it is used on', async () => {
    const { colors } = await import('@dwell-east/design-tokens');
    const lum = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i]!, 0);
    const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m) as [number, number]; return (x + 0.05) / (y + 0.05); };
    for (const [scheme, c] of Object.entries(colors)) {
      for (const fg of ['text', 'muted', 'primary', 'secondary', 'success', 'danger'] as const) for (const bg of ['background', 'surface'] as const) expect(ratio(c[fg], c[bg]), `${scheme} ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(c.onPrimary, c.primary), `${scheme} onPrimary`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(c.onDanger, c.danger), `${scheme} onDanger`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
