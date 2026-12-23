import { NextResponse, type NextRequest } from 'next/server';
import { getContext } from '@/server/container';
import { processDarajaCallback, verifyCallbackToken } from '@/server/services/payments';
import { rateLimit } from '@/server/rate-limit';
import { clientIp } from '@/server/http';

/**
 * Daraja STK callback. Authenticated by the secret path token (Daraja does not sign callbacks); optionally restrict by
 * Safaricom IP ranges at the edge. Always acknowledges with ResultCode 0 once the payload is stored, so Safaricom does
 * not retry indefinitely; processing is idempotent either way.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const ctx = await getContext();
  const { token } = await params;
  if (!verifyCallbackToken(ctx, token)) return new NextResponse(null, { status: 404 });
  try {
    rateLimit(`daraja:${clientIp(req)}`, 600, 60_000);
    const body = await req.json().catch(() => null);
    const r = await processDarajaCallback(ctx, body);
    console.info('[daraja] callback', r.outcome, r.paymentId);
    return NextResponse.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  } catch (e) {
    console.error('[daraja] callback processing failed', e);
    return NextResponse.json({ ResultCode: 1, ResultDesc: 'Temporary failure' }, { status: 500 });
  }
}
