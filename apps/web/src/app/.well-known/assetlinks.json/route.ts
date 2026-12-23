import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Android App Links verification. Served only when the release signing fingerprint(s) are configured
 * (ANDROID_CERT_SHA256 — comma-separated, from EAS credentials / Play App Signing). Otherwise 404.
 */
export function GET() {
  const pkg = process.env.ANDROID_PACKAGE ?? 'com.dwelleast.app';
  const prints = (process.env.ANDROID_CERT_SHA256 ?? '').split(',').map((s) => s.trim()).filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/i.test(s));
  if (!prints.length) return new NextResponse(null, { status: 404 });
  return NextResponse.json([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: pkg, sha256_cert_fingerprints: prints } }]);
}
