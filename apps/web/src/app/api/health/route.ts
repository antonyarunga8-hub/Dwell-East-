import { NextResponse } from 'next/server';
import { integrationStatus } from '@dwell-east/config';
import { getContext } from '@/server/container';

export const dynamic = 'force-dynamic';

/** Liveness + configuration report. Reports which integrations are configured — never secrets. */
export async function GET() {
  try {
    const ctx = await getContext();
    const started = Date.now();
    await ctx.store.query('locations', { limit: 1 });
    return NextResponse.json({ ok: true, data: { status: 'ok', env: ctx.env.APP_ENV, store: ctx.store.kind, storeLatencyMs: Date.now() - started, integrations: integrationStatus(ctx.env) } });
  } catch (e) {
    console.error('[health] check failed', e);
    return NextResponse.json({ ok: false, error: { code: 'INTERNAL', message: 'Service unavailable' } }, { status: 503 });
  }
}
