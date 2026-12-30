import { describe, expect, it } from 'vitest';
import { mobileRouteForLink } from './links';

describe('mobileRouteForLink', () => {
  it('keeps screens that exist on mobile', () => {
    expect(mobileRouteForLink('/property/2-bed-kilimani-abc123')).toBe('/property/2-bed-kilimani-abc123');
    expect(mobileRouteForLink('/agent/leads/led_123')).toBe('/agent/leads/led_123');
    expect(mobileRouteForLink('/account/viewings')).toBe('/account/viewings');
    expect(mobileRouteForLink('/account/payments?x=1')).toBe('/account/payments');
    for (const p of ['/agent/viewings', '/agent/tasks', '/account/support']) expect(mobileRouteForLink(p)).toBe(p);
  });
  it('maps web-only pages to the closest screen', () => {
    expect(mobileRouteForLink('/account/enquiries/led_1')).toBe('/account/enquiries');
    expect(mobileRouteForLink('/agent/team')).toBe('/agent');
    expect(mobileRouteForLink('/account/saved')).toBe('/saved');
    expect(mobileRouteForLink('/properties?location=kilimani&bedrooms=2')).toBe('/search?location=kilimani&bedrooms=2');
    expect(mobileRouteForLink('/account/settings')).toBe('/inbox');
    expect(mobileRouteForLink('/marketing/calendar?date=2027-03-01')).toBe('/marketing/calendar');
    expect(mobileRouteForLink('/marketing/campaigns/cmp_1')).toBe('/marketing/campaigns');
    expect(mobileRouteForLink('/marketing/niches')).toBe('/marketing');
  });
  it('rejects admin, external and malformed links', () => {
    expect(mobileRouteForLink('/admin/payments')).toBeNull();
    expect(mobileRouteForLink('/sourcing/src_1')).toBeNull();
    expect(mobileRouteForLink('https://evil.example/property/x')).toBeNull();
    expect(mobileRouteForLink('//evil.example')).toBeNull();
    expect(mobileRouteForLink(42)).toBeNull();
    expect(mobileRouteForLink('/property/../admin')).toBe('/inbox');
  });
});
