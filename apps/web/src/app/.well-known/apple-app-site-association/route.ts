import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** iOS Universal Links. Served only when APPLE_TEAM_ID is configured. Paths match the screens the app can open. */
export function GET() {
  const team = process.env.APPLE_TEAM_ID?.trim();
  const bundle = process.env.IOS_BUNDLE_ID ?? 'com.dwelleast.app';
  if (!team || !/^[A-Z0-9]{10}$/.test(team)) return new NextResponse(null, { status: 404 });
  return NextResponse.json({
    applinks: { details: [{ appIDs: [`${team}.${bundle}`], components: [{ '/': '/property/*' }, { '/': '/agent/leads/*' }, { '/': '/agent/viewings' }, { '/': '/agent/tasks' }, { '/': '/account/support' }, { '/': '/account/viewings' }, { '/': '/account/payments' }, { '/': '/account/enquiries' }] }] },
  });
}
