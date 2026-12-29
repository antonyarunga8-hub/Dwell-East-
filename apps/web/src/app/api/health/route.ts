import { NextResponse } from 'next/server';
import { integrationStatus } from '@dwell-east/config';
import type { JobHealth } from '@dwell-east/domain';
import { getContext } from '@/server/container';
import { jobsHealth } from '@/server/services/jobs';

export const dynamic = 'force-dynamic';

/** Liveness + configuration report. Reports which integrations are configured — never secrets. */
export async function GET() {
  try {
    const ctx = await getContext();
    const started = Date.now();
    await ctx.store.query('locations', { limit: 1 });
    // Counts only: an outside monitor can alert when every job, including the one that watches the others, has stopped.
    const jobs = await jobsHealth(ctx);
    const count = (h: JobHealth) => jobs.filter((j) => j.health === h).length;
    return NextResponse.json({ ok: true, data: { status: 'ok', env: ctx.env.APP_ENV, store: ctx.store.kind, storeLatencyMs: Date.now() - started, integrations: integrationStatus(ctx.env), jobs: { running: count('HEALTHY'), failing: count('FAILING'), late: count('LATE'), neverRun: count('NEVER_RUN') } } });
  } catch (e) {
    console.error('[health] check failed', e);
    return NextResponse.json({ ok: false, error: { code: 'INTERNAL', message: 'Service unavailable' } }, { status: 503 });
  }
}
