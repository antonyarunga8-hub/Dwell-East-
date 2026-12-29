import { NextResponse, type NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { getContext } from '@/server/container';
import { sweepOutbox } from '@/server/services/events';
import { escalateOverdueLeads } from '@/server/services/crm';
import { sendViewingReminders } from '@/server/services/viewings';
import { sweepPendingPayments } from '@/server/services/payments';
import { publishScheduled } from '@/server/services/cms';
import { notifyDueFollowUps } from '@/server/services/sourcing';
import { notifyDuePosts, sendMarketingEmails } from '@/server/services/marketing';
import { sendSearchAlerts } from '@/server/services/saved-searches';

const JOBS = {
  outbox: sweepOutbox,
  'lead-escalation': escalateOverdueLeads,
  'viewing-reminders': sendViewingReminders,
  'payment-sweep': sweepPendingPayments,
  'cms-scheduled': publishScheduled,
  'sourcing-follow-ups': notifyDueFollowUps,
  'marketing-posts': notifyDuePosts,
  'marketing-emails': sendMarketingEmails,
  'search-alerts': sendSearchAlerts,
} as const;

/** Scheduled jobs. Call with `Authorization: Bearer $CRON_SECRET` every 5 minutes (Cloud Scheduler / Vercel Cron). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ job: string }> }) {
  const ctx = await getContext();
  const secret = ctx.env.CRON_SECRET;
  const given = (req.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) return new NextResponse(null, { status: 401 });
  const { job } = await params;
  const fn = JOBS[job as keyof typeof JOBS];
  if (!fn) return new NextResponse(null, { status: 404 });
  const processed = await fn(ctx);
  return NextResponse.json({ ok: true, data: { job, processed } });
}
