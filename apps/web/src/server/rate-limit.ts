import 'server-only';
import { DomainError } from '@dwell-east/domain';

/**
 * Fixed-window in-process rate limiter. Adequate per instance; for multi-instance deployments put an edge/WAF limit in front
 * (documented in documentation/security). Keys are hashed client IP + route.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 50_000) for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    return;
  }
  b.count++;
  if (b.count > limit) throw new DomainError('RATE_LIMITED', 'Too many requests. Please wait a moment and try again.');
}
