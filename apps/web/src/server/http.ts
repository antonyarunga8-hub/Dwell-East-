import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { ZodError, type ZodType } from 'zod';
import { DomainError, httpStatusFor, type Actor } from '@dwell-east/domain';
import { fieldErrors } from '@dwell-east/validation';
import type { ApiResponse } from '@dwell-east/contracts';
import { getContext } from './container';
import type { ServiceContext } from './context';
import { actorFromIdentity, verifyRequestIdentity, type VerifiedIdentity } from './auth';
import { rateLimit } from './rate-limit';

export interface HandlerArgs<P> {
  req: NextRequest;
  ctx: ServiceContext;
  actor: Actor | null;
  identity: VerifiedIdentity | null;
  params: P;
  ip: string;
}

export interface HandlerOptions {
  rateLimit?: { limit: number; windowMs: number };
}

/**
 * Client IP for rate limiting. The LEFTMOST X-Forwarded-For entry is client-controlled and spoofable, so we use the
 * entry appended by our nearest proxy (rightmost), or x-real-ip set by the platform. Behind several proxies, set
 * TRUSTED_PROXY_HOPS to the number of trusted proxies.
 */
export function clientIp(req: NextRequest): string {
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS ?? 1) || 1);
  const chain = (req.headers.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return chain[Math.max(0, chain.length - hops)] ?? 'unknown';
}

/** Wrap a Route Handler: identity resolution, rate limiting, CSRF origin check, uniform error envelope. */
export function handle<P = Record<string, string>, T = unknown>(
  fn: (a: HandlerArgs<P>) => Promise<T>,
  options: HandlerOptions = {},
) {
  return async (req: NextRequest, route: { params: Promise<P> }): Promise<NextResponse<ApiResponse<T>>> => {
    try {
      const ctx = await getContext();
      const ip = clientIp(req);
      if (options.rateLimit) rateLimit(`${ip}:${req.nextUrl.pathname}`, options.rateLimit.limit, options.rateLimit.windowMs);
      // CSRF: state-changing browser requests must come from our own origin. Bearer-token API calls (mobile) carry no cookies.
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        const origin = req.headers.get('origin');
        if (origin && origin !== req.nextUrl.origin && !req.headers.get('authorization')) {
          throw new DomainError('FORBIDDEN', 'Cross-origin request rejected');
        }
      }
      const identity = await verifyRequestIdentity(ctx, req.headers);
      const actor = await actorFromIdentity(ctx, identity);
      const data = await fn({ req, ctx, actor, identity, params: await route.params, ip });
      return NextResponse.json({ ok: true, data }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
      return errorResponse(e) as NextResponse<ApiResponse<T>>;
    }
  };
}

export function errorResponse(e: unknown) {
  if (e instanceof ZodError) {
    return NextResponse.json({ ok: false, error: { code: 'VALIDATION_FAILED', message: 'Please check the highlighted fields', fields: fieldErrors(e) } }, { status: 400 });
  }
  if (e instanceof DomainError) {
    return NextResponse.json({ ok: false, error: { code: e.code, message: e.message } }, { status: httpStatusFor[e.code] });
  }
  console.error('[api] unhandled error', e);
  return NextResponse.json({ ok: false, error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' } }, { status: 500 });
}

export async function parseBody<S extends ZodType>(req: NextRequest, schema: S) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new DomainError('VALIDATION_FAILED', 'Request body must be JSON');
  }
  return schema.parse(json) as S['_output'];
}

export function parseQuery<S extends ZodType>(req: NextRequest, schema: S) {
  return schema.parse(Object.fromEntries(req.nextUrl.searchParams)) as S['_output'];
}

export function requireActor(actor: Actor | null): Actor {
  if (!actor) throw new DomainError('UNAUTHENTICATED', 'Sign in required');
  return actor;
}
