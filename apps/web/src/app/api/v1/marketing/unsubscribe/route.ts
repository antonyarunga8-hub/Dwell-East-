import { handle } from '@/server/http';
import { unsubscribe } from '@/server/services/marketing';

/** POST only: mail scanners that follow links must not unsubscribe people. Also serves RFC 8058 one-click requests. */
export const POST = handle(async ({ req, ctx }) => unsubscribe(ctx, req.nextUrl.searchParams.get('token') ?? ''), { rateLimit: { limit: 60, windowMs: 60_000 } });
