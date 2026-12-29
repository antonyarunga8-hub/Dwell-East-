import type { Agent, Lead, Notification, NotificationChannel, Payment, Property, UserProfile, Viewing } from '@dwell-east/domain';
import { formatMoney } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';

interface TemplateSubject { lead: Lead | null; viewing: Viewing | null; payment: Payment | null; property: Property | null; data?: Record<string, unknown> }

const fmtTime = (iso: string) => new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' }).format(new Date(iso));

/** Message templates. WhatsApp template names must match templates approved in Meta Business Manager. */
export function renderTemplate(template: string, s: TemplateSubject): { title: string; body: string; link: string | null; whatsappParams: string[] } {
  const p = s.property?.title ?? 'a property';
  const d = (k: string) => String(s.data?.[k] ?? '');
  switch (template) {
    case 'lead_assigned':
      return { title: 'New lead assigned', body: `${s.lead?.name ?? 'A customer'} is interested in ${p}.`, link: s.lead ? `/agent/leads/${s.lead.id}` : null, whatsappParams: [s.lead?.name ?? '', p] };
    case 'viewing_requested':
      return { title: 'New viewing request', body: `${s.viewing?.customerName} requested a viewing of ${p} on ${s.viewing ? fmtTime(s.viewing.startsAt) : ''}.`, link: '/agent/viewings', whatsappParams: [s.viewing?.customerName ?? '', p, s.viewing ? fmtTime(s.viewing.startsAt) : ''] };
    case 'viewing_confirmed':
      return { title: 'Viewing confirmed', body: `Your viewing of ${p} is confirmed for ${s.viewing ? fmtTime(s.viewing.startsAt) : ''}.`, link: '/account/viewings', whatsappParams: [p, s.viewing ? fmtTime(s.viewing.startsAt) : ''] };
    case 'viewing_reminder':
      return { title: 'Viewing reminder', body: `Reminder: viewing of ${p} at ${s.viewing ? fmtTime(s.viewing.startsAt) : ''}.`, link: '/account/viewings', whatsappParams: [p, s.viewing ? fmtTime(s.viewing.startsAt) : ''] };
    case 'lead_escalated':
      return { title: 'Lead needs attention', body: `A lead for ${p} has not been handled within the response time.`, link: s.lead ? `/agent/leads/${s.lead.id}` : null, whatsappParams: [p] };
    case 'payment_initiated':
      return { title: 'Check your phone', body: `An M-Pesa prompt for ${s.payment ? formatMoney(s.payment.amountMinor) : ''} was sent. Enter your PIN to complete payment.`, link: '/account/payments', whatsappParams: [] };
    case 'payment_confirmed':
      return { title: 'Payment confirmed', body: `M-Pesa payment ${s.payment?.mpesaReceiptNumber ?? ''} of ${s.payment ? formatMoney(s.payment.amountMinor) : ''} for ${p} was received.`, link: '/account/payments', whatsappParams: [s.payment?.mpesaReceiptNumber ?? '', s.payment ? formatMoney(s.payment.amountMinor) : '', p] };
    case 'payment_reconciliation_required':
      return { title: 'Payment needs reconciliation', body: `Payment ${s.payment?.paymentId} requires manual review.`, link: '/admin/payments', whatsappParams: [] };
    case 'listing_approved':
      return { title: 'Listing approved', body: `${p} is now live on Dwell East.`, link: s.property ? `/property/${s.property.slug}` : null, whatsappParams: [p] };
    case 'listing_rejected':
      return { title: 'Listing needs changes', body: `${p} was not approved: ${s.property?.rejectionReason ?? ''}`, link: '/agent/listings', whatsappParams: [p, s.property?.rejectionReason ?? ''] };
    case 'sourcing_received':
      return { title: 'New property offered', body: `An owner has offered a home in ${d('location')}. Assign it to a sourcing officer.`, link: `/sourcing/${d('opportunityId')}`, whatsappParams: [] };
    case 'sourcing_assigned':
      return { title: 'Property opportunity assigned', body: `You are now responsible for a home in ${d('location')}.`, link: `/sourcing/${d('opportunityId')}`, whatsappParams: [] };
    case 'sourcing_follow_up_due':
      return { title: 'Owner follow-up due', body: d('note') || `Follow up on the home in ${d('location')}.`, link: `/sourcing/${d('opportunityId')}`, whatsappParams: [] };
    case 'sourcing_submitted':
      return { title: 'Property needs a decision', body: `A home in ${d('location')} is ready for approval.`, link: `/sourcing/${d('opportunityId')}`, whatsappParams: [] };
    case 'sourcing_decided':
      return { title: d('approved') === 'true' ? 'Property approved' : 'Property not approved', body: `A decision was made on the home in ${d('location')}.`, link: `/sourcing/${d('opportunityId')}`, whatsappParams: [] };
    case 'marketing_review_requested':
      return { title: 'Marketing approval needed', body: `“${d('name')}” is waiting for your review.`, link: d('link') || '/marketing', whatsappParams: [] };
    case 'marketing_post_due':
      return { title: 'Post due now', body: `Publish “${d('name')}”, then record its link.`, link: '/marketing/calendar', whatsappParams: [] };
    case 'marketing_post_scheduled':
      return { title: 'Post approved', body: `“${d('name')}” is approved for ${d('scheduledFor') ? fmtTime(d('scheduledFor')) : 'its planned time'}. ${d('automatic') === 'true' ? 'It will publish by itself.' : 'We’ll remind you to post it.'}`, link: '/marketing/calendar', whatsappParams: [] };
    case 'marketing_post_failed':
      return { title: 'A post was not published', body: `“${d('name')}”: ${d('reason')}`, link: '/marketing/calendar', whatsappParams: [] };
    case 'marketing_task_assigned':
      return { title: 'Marketing task', body: d('name'), link: '/marketing/tasks', whatsappParams: [] };
    case 'marketing_consent_changed':
      return { title: d('granted') === 'true' ? 'You’ll hear from us' : 'Marketing messages are off', body: d('granted') === 'true' ? 'You chose to receive news and offers from Dwell East. You can turn this off at any time.' : 'We won’t send you news or offers. Messages about your enquiries, viewings and payments continue.', link: '/account/settings', whatsappParams: [] };
    case 'job_failed':
      return { title: 'A scheduled job needs attention', body: `${d('name')}: ${d('message')}`, link: '/admin/jobs', whatsappParams: [] };
    case 'viewing_request_received':
      return { title: 'Viewing requested', body: `We’ve passed your request to view ${p} to the agent. They’ll confirm the time.`, link: '/account/viewings', whatsappParams: [] };
    case 'lead_follow_up':
      return { title: 'A lead is waiting for you', body: `Someone asked about ${p} and has not had an answer.`, link: s.lead ? `/agent/leads/${s.lead.id}` : null, whatsappParams: [] };
    case 'search_alert':
      return { title: 'New homes for your search', body: `${d('count')} new ${d('count') === '1' ? 'home matches' : 'homes match'} “${d('name')}”.`, link: d('link') || '/account/saved', whatsappParams: [] };
    case 'support_replied':
      return { title: 'We replied to your request', body: `There is a new reply about “${d('subject')}”.`, link: '/account/support', whatsappParams: [] };
    default:
      return { title: 'Dwell East update', body: 'You have a new update.', link: null, whatsappParams: [] };
  }
}

/**
 * Create one notification record per channel and attempt delivery. Respects user preferences and WhatsApp opt-in.
 * Status meaning: SUBMITTED = accepted by provider (not proof of delivery); DELIVERED/READ only via provider webhooks.
 * Unconfigured channels are recorded as SKIPPED with a reason — never reported as sent.
 */
export async function notify(ctx: ServiceContext, input: { recipientUid: string; template: string; channels: NotificationChannel[]; idempotencyKey: string; subject: TemplateSubject }) {
  const user = await ctx.store.get<UserProfile>(COLLECTIONS.users, input.recipientUid);
  if (!user || user.status !== 'ACTIVE') return;
  const content = renderTemplate(input.template, input.subject);
  const now = ctx.now().toISOString();

  for (const channel of input.channels) {
    const id = `ntf_${input.idempotencyKey.replace(/[^A-Za-z0-9_]/g, '_')}_${channel}`.slice(0, 200);
    const existing = await ctx.store.get<Notification>(COLLECTIONS.notifications, id);
    if (existing && existing.status !== 'FAILED' && existing.status !== 'QUEUED') continue; // idempotent
    const base: Notification = existing ?? {
      id, recipientUid: user.uid, channel, template: input.template, title: content.title, body: content.body, link: content.link,
      status: 'QUEUED', statusReason: null, providerMessageId: null, idempotencyKey: input.idempotencyKey, attempts: 0, readAt: null, createdAt: now, updatedAt: now,
    };
    const result = await deliver(ctx, channel, user, content, id).catch((e: Error) => ({ status: 'FAILED' as const, reason: e.message, providerMessageId: null }));
    await ctx.store.set<Notification>(COLLECTIONS.notifications, id, {
      ...base, status: result.status, statusReason: result.reason, providerMessageId: result.providerMessageId, attempts: base.attempts + 1, updatedAt: ctx.now().toISOString(),
    });
    if (result.status === 'FAILED') throw new Error(`Notification ${id} failed: ${result.reason}`);
  }
}

async function deliver(ctx: ServiceContext, channel: NotificationChannel, user: UserProfile, content: ReturnType<typeof renderTemplate>, id: string): Promise<{ status: Notification['status']; reason: string | null; providerMessageId: string | null }> {
  if (channel === 'IN_APP') return { status: 'DELIVERED', reason: 'Stored in in-app inbox', providerMessageId: null };
  if (!user.notificationPreferences?.[channel]) return { status: 'SKIPPED', reason: 'Disabled in user preferences', providerMessageId: null };
  if (channel === 'EMAIL') {
    if (!ctx.integrations.email) return { status: 'SKIPPED', reason: 'Email provider not configured', providerMessageId: null };
    const r = await ctx.integrations.email.send({ to: user.email, subject: content.title, text: content.link ? `${content.body}\n\n${process.env.NEXT_PUBLIC_SITE_URL ?? ''}${content.link}` : content.body, idempotencyKey: id });
    return { status: 'SUBMITTED', reason: null, providerMessageId: r.messageId };
  }
  if (channel === 'WHATSAPP') {
    if (!user.whatsappOptIn?.granted) return { status: 'SKIPPED', reason: 'No WhatsApp opt-in', providerMessageId: null };
    if (!user.phone) return { status: 'SKIPPED', reason: 'No phone number', providerMessageId: null };
    if (!ctx.integrations.whatsapp) return { status: 'SKIPPED', reason: 'WhatsApp not configured', providerMessageId: null };
    const r = await ctx.integrations.whatsapp.sendTemplate({ to: user.phone, template: `dwell_${content.title.toLowerCase().replace(/[^a-z]+/g, '_')}`.replace(/_+$/, ''), language: 'en', bodyParams: content.whatsappParams });
    return { status: 'SUBMITTED', reason: null, providerMessageId: r.messageId };
  }
  // PUSH
  const tokens = (await ctx.store.query<{ token: string }>(COLLECTIONS.pushTokens, { where: [['uid', '==', user.uid]], limit: 10 })).map((t) => t.token);
  if (tokens.length === 0) return { status: 'SKIPPED', reason: 'No registered devices', providerMessageId: null };
  if (!ctx.integrations.push) return { status: 'SKIPPED', reason: 'Push not configured', providerMessageId: null };
  const r = await ctx.integrations.push.send({ tokens, title: content.title, body: content.body, data: content.link ? { link: content.link } : undefined });
  return { status: 'SUBMITTED', reason: null, providerMessageId: r.ticketIds[0] ?? null };
}

/** Apply a WhatsApp status webhook (sent/delivered/read/failed) to the matching notification. */
export async function applyWhatsAppStatus(ctx: ServiceContext, providerMessageId: string, status: string, errorTitle?: string) {
  const [n] = await ctx.store.query<Notification>(COLLECTIONS.notifications, { where: [['providerMessageId', '==', providerMessageId]], limit: 1 });
  if (!n) return false;
  const map: Record<string, Notification['status']> = { delivered: 'DELIVERED', read: 'READ', failed: 'FAILED', sent: 'SUBMITTED' };
  const next = map[status];
  if (!next) return false;
  await ctx.store.update(COLLECTIONS.notifications, n.id, { status: next, statusReason: errorTitle ?? null, updatedAt: ctx.now().toISOString() });
  return true;
}

export type { Agent };
