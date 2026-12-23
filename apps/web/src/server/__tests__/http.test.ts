import { afterEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { clientIp } from '../http';

const req = (headers: Record<string, string>) => new NextRequest('http://localhost/api/v1/enquiries', { headers });

describe('clientIp (rate-limit key)', () => {
  afterEach(() => { delete process.env.TRUSTED_PROXY_HOPS; });
  it('ignores client-supplied leftmost X-Forwarded-For entries', () => {
    expect(clientIp(req({ 'x-forwarded-for': '1.1.1.1, 9.9.9.9' }))).toBe('9.9.9.9');
    expect(clientIp(req({ 'x-forwarded-for': 'spoofed, 2.2.2.2, 9.9.9.9' }))).toBe('9.9.9.9');
  });
  it('prefers the platform-set x-real-ip', () => {
    expect(clientIp(req({ 'x-real-ip': '8.8.8.8', 'x-forwarded-for': '1.1.1.1' }))).toBe('8.8.8.8');
  });
  it('honours TRUSTED_PROXY_HOPS for multi-proxy setups', () => {
    process.env.TRUSTED_PROXY_HOPS = '2';
    expect(clientIp(req({ 'x-forwarded-for': 'spoofed, 3.3.3.3, 10.0.0.1' }))).toBe('3.3.3.3');
  });
  it('falls back to a shared bucket when no address is known', () => {
    expect(clientIp(req({}))).toBe('unknown');
  });
});
