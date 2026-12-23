import { NextResponse } from 'next/server';
import { getContext } from '@/server/container';
import { seedDevelopmentFixtures } from '@/server/dev-fixtures';

/**
 * DEVELOPMENT ONLY. Creates clearly labelled test accounts (and, with ?listings=1, "[DEV FIXTURE]" listings) in the
 * in-memory store. Refuses outside development/test or when the Firestore store is in use.
 */
export async function POST(req: Request) {
  const ctx = await getContext();
  if (!ctx.env.DEV_AUTH_ENABLED || (ctx.env.APP_ENV !== 'development' && ctx.env.APP_ENV !== 'test') || ctx.store.kind !== 'memory') {
    return new NextResponse(null, { status: 404 });
  }
  const withListings = new URL(req.url).searchParams.get('listings') === '1';
  return NextResponse.json({ ok: true, data: await seedDevelopmentFixtures(ctx, withListings) });
}
