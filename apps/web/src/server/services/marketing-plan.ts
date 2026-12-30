import {
  DomainError, PLAN_BUDGET_SPLIT, PLAN_ITEMS, PLAN_MONTHS, STARTING_TIMES, listingCaption, planDate, planMonthOf,
  type Actor, type Campaign, type MarketingEmail, type MarketingPlan, type MarketingPost, type MarketingResponsibility, type MarketingTask, type PlanItem, type PlanMonth, type Property,
} from '@dwell-east/domain';
import { requirePermission } from '@dwell-east/permissions';
import { formatMoney } from '@dwell-east/utilities';
import { postInputSchema, type listingPostSchema, type planLoadSchema, type z } from '@dwell-east/validation';
import type { ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';
import { audit, auditEntry } from './audit';
import { campaignIdFor } from './attribution';
import { createCampaign, savePost } from './marketing';
import { holderOf, updateMarketingTask } from './marketing-department';

const at = (date: string, time: string) => new Date(`${date}T${time}:00+03:00`).toISOString();
const itemId = (plan: MarketingPlan, key: string, suffix: string) => `${plan.id}_${key}_${suffix}`;
const latest = async (ctx: ServiceContext) => (await ctx.store.query<MarketingPlan>(COLLECTIONS.marketingPlans, { orderBy: [['startsOn', 'desc']], limit: 1 }))[0] ?? null;

/** Everything one plan item becomes. Ids come from the plan, so loading a month again adds only what is missing. */
function records(plan: MarketingPlan, campaign: Campaign, item: PlanItem, who: Record<string, string | null>, actor: Actor, now: string) {
  const date = planDate(plan.startsOn, item.day);
  const stamp = { createdAt: now, updatedAt: now };
  const task = (suffix: string, role: MarketingResponsibility, title: string, notes: string, due: string, deliverable: string, extra: Partial<MarketingTask> = {}): MarketingTask => ({
    id: itemId(plan, item.key, suffix), title: title.slice(0, 200), notes, campaignId: campaign.id, propertyId: null, responsibility: role, assigneeUid: who[role] ?? null, priority: 'MEDIUM', status: 'OPEN', dueAt: due, sourceKey: `${plan.id}:${item.key}`, dependsOn: [], assetIds: [], deliverable, createdBy: actor.uid, completedAt: null, ...stamp, ...extra,
  });
  const posts = item.posts.map((p, i): MarketingPost => ({
    id: itemId(plan, item.key, p.platform.toLowerCase()), campaignId: campaign.id, platform: p.platform, title: p.title, text: p.text, linkPath: item.link, scheduledFor: at(date, p.time), status: 'DRAFT',
    assigneeUid: who.SOCIAL_MEDIA_MANAGER ?? actor.uid, authorUid: actor.uid, approvedBy: null, reviewNote: null, assets: [], variantOf: i ? itemId(plan, item.key, item.posts[0]!.platform.toLowerCase()) : null, publishMode: 'MANUAL', attempts: 0, nextAttemptAt: null, publishedUrl: null, publishedAt: null, dueNotifiedAt: null,
    niche: item.niche, format: p.format, brief: p.brief, origin: 'PLAN', aiRunId: null, propertyId: null, version: 1, dependsOnId: null, archivedAt: null, ...stamp,
  }));
  const tasks: MarketingTask[] = [];
  const before = (days: number) => at(planDate(plan.startsOn, item.day - days), '17:00');
  if (item.kind === 'ARTICLE') tasks.push(task('article', item.role, `Write the article: ${item.title}`, item.detail, at(date, STARTING_TIMES.FACEBOOK), 'An article in Pages and articles, sent for review'));
  if (item.kind === 'LISTING') tasks.push(task('listing', item.role, item.title, item.detail, at(date, '12:00'), 'A post written from one live listing, sent for approval', { priority: 'HIGH' }));
  if (item.role === 'GRAPHIC_DESIGNER' || item.role === 'VIDEO_CREATOR') tasks.push(task('artwork', item.role, `Make the ${item.role === 'VIDEO_CREATOR' ? 'video' : 'artwork'}: ${item.title}`, `${item.posts[0]!.brief.visual}\n\n${item.posts[0]!.brief.script.join('\n')}`, before(2), `Files added to ${item.posts.length > 1 ? 'both posts' : 'the post'}, with image descriptions`));
  const email: MarketingEmail | null = item.kind !== 'EMAIL' ? null : { id: itemId(plan, item.key, 'email'), campaignId: campaign.id, subject: item.title, body: item.detail, segment: { kind: 'ALL_OPTED_IN', listingType: null, locationSlug: null }, status: 'DRAFT', authorUid: actor.uid, approvedBy: null, reviewNote: null, cursor: null, submitted: 0, failed: 0, unsubscribed: 0, sentAt: null, ...stamp };
  if (email) tasks.push(task('email', item.role, `Get approval and send: ${item.title}`, 'The draft is on the campaign page. It goes only to people who chose to receive marketing email.' + (item.sources.length ? `\n\nIt states facts. Read the sources again before you ask for approval:\n${item.sources.map((s) => `- ${s.title}: ${s.url}`).join('\n')}` : ''), at(date, '16:00'), 'An approved email, sent to people who opted in'));
  return { posts, tasks, email };
}
/** Work for the month as a whole. */
function monthTasks(plan: MarketingPlan, m: PlanMonth, campaign: Campaign, who: Record<string, string | null>, actor: Actor, now: string): MarketingTask[] {
  const first = (m.weeks[0] - 1) * 7;
  const t = (key: string, role: MarketingResponsibility, title: string, notes: string, day: number, deliverable: string): MarketingTask => ({ id: `${plan.id}_${m.key}_${key}`, title, notes, campaignId: campaign.id, propertyId: null, responsibility: role, assigneeUid: who[role] ?? null, priority: 'HIGH', status: 'OPEN', dueAt: at(planDate(plan.startsOn, day), '17:00'), sourceKey: `${plan.id}:${m.key}`, dependsOn: [], assetIds: [], deliverable, createdBy: actor.uid, completedAt: null, createdAt: now, updatedAt: now });
  return [
    t('budget', 'MARKETING_DIRECTOR', `Decide the budget for “${m.name}”`, `The plan works with no paid budget. If you approve one, decide the amount yourself. A starting split to discuss:\n${PLAN_BUDGET_SPLIT.map((b) => `- ${b.share}%: ${b.line}`).join('\n')}`, first, 'An amount on the campaign, or a note that there is no paid activity'),
    ...m.reviews.map((r, i) => t(`review${i + 1}`, 'MARKETING_ANALYST', r, `Use the Results page. Measures for this month:\n${m.measures.map((x) => `- ${x}`).join('\n')}`, (Number(/week (\d+)/.exec(r)?.[1] ?? m.weeks[1]) * 7) - 3, 'What we learnt, written on the campaign')),
  ];
}

/** Load one month as drafts. Nothing is approved, published, sent or paid for by loading it. */
export async function loadPlanMonth(ctx: ServiceContext, actor: Actor, input: z.infer<typeof planLoadSchema>) {
  requirePermission(actor, 'marketing:work');
  const now = ctx.now().toISOString();
  const today = new Date(ctx.now().getTime() + 3 * 3600_000).toISOString().slice(0, 10);
  const m = PLAN_MONTHS.find((x) => x.key === input.month)!;
  const known = input.startsOn ? await ctx.store.get<MarketingPlan>(COLLECTIONS.marketingPlans, `plan_${input.startsOn}`) : await latest(ctx);
  if (!known && !input.startsOn) throw new DomainError('VALIDATION_FAILED', 'Choose the Monday the plan starts', { startsOn: 'Choose a Monday' });
  if (!known && input.month !== 'm1') throw new DomainError('INVALID_TRANSITION', 'Load month 1 first');
  if (!known && input.startsOn! < today) throw new DomainError('VALIDATION_FAILED', 'Choose a Monday that has not passed', { startsOn: 'Choose today or later' });
  const plan: MarketingPlan = known ?? { id: `plan_${input.startsOn}`, startsOn: input.startsOn!, loadedMonths: [], campaignIds: {}, createdBy: actor.uid, createdAt: now, updatedAt: now };

  const code = `${m.code}-${plan.startsOn}`;
  const items = PLAN_ITEMS.filter((i) => i.week >= m.weeks[0] && i.week <= m.weeks[1]);
  const campaign = (await ctx.store.get<Campaign>(COLLECTIONS.campaigns, campaignIdFor(code))) ?? (await createCampaign(ctx, actor, {
    name: `${m.name} (90-day plan, month ${m.key.slice(1)})`, code, objective: m.objective, channels: m.channels, audience: `${m.goal} Message: ${m.message}`, budget: 0, type: m.type, createLandingPage: false, landingPath: m.landingPath,
    startsOn: planDate(plan.startsOn, (m.weeks[0] - 1) * 7), endsOn: planDate(plan.startsOn, items.at(-1)!.day),
  }, { planId: plan.id, niche: m.primary[0]! }));

  const roles = [...new Set<MarketingResponsibility>([...items.map((i) => i.role), 'SOCIAL_MEDIA_MANAGER', 'MARKETING_DIRECTOR', 'MARKETING_ANALYST'])];
  const who = Object.fromEntries(await Promise.all(roles.map(async (r) => [r, await holderOf(ctx, r)] as const)));
  const upcoming = items.filter((i) => planDate(plan.startsOn, i.day) >= today);
  const docs = [...monthTasks(plan, m, campaign, who, actor, now).filter((t) => t.dueAt > now).map((t) => [COLLECTIONS.marketingTasks, t] as const), ...upcoming.flatMap((i) => {
    const r = records(plan, campaign, i, who, actor, now);
    return [...r.posts.map((p) => [COLLECTIONS.marketingPosts, p] as const), ...r.tasks.map((t) => [COLLECTIONS.marketingTasks, t] as const), ...(r.email ? [[COLLECTIONS.marketingEmails, r.email] as const] : [])];
  })];
  let added = 0;
  for (let i = 0; i < docs.length; i += 25) {
    const batch = docs.slice(i, i + 25);
    added += await ctx.store.transaction(async (tx) => {
      const there = await Promise.all(batch.map(([c, d]) => tx.get(c, d.id)));
      for (const [j, [c, d]] of batch.entries()) if (!there[j]) tx.set(c, d.id, d);
      return there.filter((x) => !x).length;
    });
  }
  // Marked as loaded last: if anything above fails, loading again finishes the job.
  await ctx.store.transaction(async (tx) => {
    const cur = (await tx.get<MarketingPlan>(COLLECTIONS.marketingPlans, plan.id)) ?? plan;
    tx.set<MarketingPlan>(COLLECTIONS.marketingPlans, plan.id, { ...cur, loadedMonths: [...new Set([...cur.loadedMonths, m.key])], campaignIds: { ...cur.campaignIds, [m.key]: campaign.id }, updatedAt: now });
  });
  await audit(ctx, auditEntry(ctx, actor, 'marketing.plan_loaded', { kind: 'marketing_plan', id: plan.id }, { after: { month: m.key, added, skippedPast: items.length - upcoming.length } }));
  return { added, skippedPast: items.length - upcoming.length, ...(await getPlan(ctx, actor)) };
}

/** The latest plan and where each item has got to. The words themselves ship with the app. */
export async function getPlan(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'marketing:work');
  const plan = await latest(ctx);
  if (!plan) return { plan: null, progress: {} as Record<string, { kind: 'post' | 'task' | 'email'; id: string; status: string; label: string }[]> };
  const items = PLAN_ITEMS.filter((i) => plan.loadedMonths.includes(planMonthOf(i.week).key));
  const ids = { posts: items.flatMap((i) => i.posts.map((p) => itemId(plan, i.key, p.platform.toLowerCase()))), tasks: items.flatMap((i) => ['article', 'listing', 'artwork', 'email'].map((s) => itemId(plan, i.key, s))), emails: items.filter((i) => i.kind === 'EMAIL').map((i) => itemId(plan, i.key, 'email')) };
  const many = async <T,>(c: string, all: string[]) => { const out: T[] = []; for (let i = 0; i < all.length; i += 200) out.push(...(await ctx.store.getMany<T>(c, all.slice(i, i + 200)))); return out; };
  const [posts, tasks, emails] = await Promise.all([many<MarketingPost>(COLLECTIONS.marketingPosts, ids.posts), many<MarketingTask>(COLLECTIONS.marketingTasks, ids.tasks), many<MarketingEmail>(COLLECTIONS.marketingEmails, ids.emails)]);
  const progress: Record<string, { kind: 'post' | 'task' | 'email'; id: string; status: string; label: string }[]> = {};
  const put = (id: string, x: { kind: 'post' | 'task' | 'email'; status: string; label: string }) => { const key = id.slice(plan.id.length + 1).split('_')[0]!; (progress[key] ??= []).push({ id, ...x }); };
  for (const p of posts) put(p.id, { kind: 'post', status: p.status, label: p.platform });
  for (const t of tasks) put(t.id, { kind: 'task', status: t.status, label: t.title });
  for (const e of emails) put(e.id, { kind: 'email', status: e.status, label: 'Email' });
  return { plan, progress };
}

/** Listings a post may promote. */
export async function promotable(ctx: ServiceContext, actor: Actor) {
  requirePermission(actor, 'marketing:work');
  const rows = await ctx.store.query<Property>(COLLECTIONS.properties, { where: [['status', '==', 'AVAILABLE']], orderBy: [['publishedAt', 'desc']], limit: 200 });
  return rows.map((p) => ({ id: p.id, slug: p.slug, title: p.title, locationLabel: p.locationLabel, price: priceLabel(p) }));
}
const priceLabel = (p: Property) => `${formatMoney(p.priceMinor, p.currency)}${p.pricePeriod === 'MONTH' ? ' a month' : ''}`;

/** Draft posts written only from the listing’s own details. The photos stay on the listing page until someone adds images. */
export async function postsFromListing(ctx: ServiceContext, actor: Actor, input: z.infer<typeof listingPostSchema>) {
  requirePermission(actor, 'marketing:work');
  const p = await ctx.store.get<Property>(COLLECTIONS.properties, input.propertyId);
  if (p?.status !== 'AVAILABLE') throw new DomainError('VALIDATION_FAILED', 'Choose a listing that is on the market', { propertyId: 'Not on the market' });
  const text = listingCaption({ ...p, priceLabel: priceLabel(p), amenities: p.amenities.map((a) => a.replaceAll('_', ' ')) });
  const day = new Date(input.scheduledFor).toISOString().slice(0, 10).replaceAll('-', '');
  const made: MarketingPost[] = [];
  for (const platform of [...new Set(input.platforms)]) {
    made.push(await savePost(ctx, actor, postInputSchema.parse({
      campaignId: input.campaignId, platform, title: `Listing: ${p.title}`.slice(0, 120), text, linkPath: `/property/${p.slug}`, scheduledFor: input.scheduledFor, propertyId: p.id, format: 'PROPERTY_LISTING',
      brief: { objective: 'Bring viewing requests to this listing.', cta: 'Book a viewing', visual: 'Photos of this home only, from its listing.', assetsNeeded: ['Photos the agent has the right to share'], measurement: 'Leads and viewings credited to this post’s link.', sources: [{ title: `Listing ${p.reference}`, url: null, checkedOn: ctx.now().toISOString().slice(0, 10) }] },
    }), undefined, { id: `pst_${p.id}_${platform.toLowerCase()}_${day}`, origin: 'PERSON' }));
  }
  if (input.taskId) await updateMarketingTask(ctx, actor, input.taskId, { status: 'DONE' });
  return made;
}
