import { NextResponse } from 'next/server';
import { getContext } from '@/server/container';
import { fixturesAllowed } from '@/server/dev-fixtures';

/** DEVELOPMENT ONLY. The labelled image test listings use. Not found in staging and production. */
export async function GET() {
  if (!fixturesAllowed(await getContext())) return new NextResponse(null, { status: 404 });
  return new NextResponse(IMAGE, { headers: { 'Content-Type': 'image/svg+xml' } });
}

const IMAGE = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000"><rect width="1600" height="1000" fill="#C7E9D4"/><rect x="40" y="40" width="1520" height="920" fill="none" stroke="#164E45" stroke-width="6" stroke-dasharray="24 18"/><text x="800" y="480" font-family="sans-serif" font-size="64" font-weight="700" fill="#164E45" text-anchor="middle">DEV FIXTURE</text><text x="800" y="560" font-family="sans-serif" font-size="36" fill="#164E45" text-anchor="middle">Placeholder image — not a real property</text></svg>`;
