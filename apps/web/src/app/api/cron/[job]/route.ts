import { NextResponse, type NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { isJobName } from '@dwell-east/domain';
import { getContext } from '@/server/container';
import { runJob } from '@/server/services/jobs';

/** Scheduled jobs. Call each with `Authorization: Bearer $CRON_SECRET` every 5 minutes. A failed run answers 500 so the scheduler can retry. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ job: string }> }) {
  const ctx = await getContext();
  const secret = Buffer.from(ctx.env.CRON_SECRET ?? '');
  const given = Buffer.from((req.headers.get('authorization') ?? '').replace(/^Bearer /, ''));
  if (!secret.length || given.length !== secret.length || !timingSafeEqual(given, secret)) return new NextResponse(null, { status: 401 });
  const { job } = await params;
  if (!isJobName(job)) return new NextResponse(null, { status: 404 });
  const { ok, processed, skipped } = await runJob(ctx, job);
  return NextResponse.json({ ok, data: { job, processed, skipped } }, { status: ok ? 200 : 500 });
}
