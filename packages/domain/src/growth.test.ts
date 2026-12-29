import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN_TRANSITIONS, COMMISSION_TRANSITIONS, EMAIL_TRANSITIONS, POST_TRANSITIONS, SOURCING_TRANSITIONS,
  acquisitionType, approvalBlockers, canTransition, commissionAmount, emptySourcingChecks, isPlatformUrl, sourcingDedupKeys, trackedPath,
} from './index';

const none = { utmSource: null, utmMedium: null, utmCampaign: null, utmContent: null, landingPath: null, referrerHost: null };

describe('sourcing', () => {
  it('cannot reach a listing without approval', () => {
    for (const s of ['NEW', 'CONTACTED', 'VERIFICATION', 'NEGOTIATION', 'PENDING_APPROVAL', 'REJECTED', 'LOST'] as const) expect(canTransition(SOURCING_TRANSITIONS, s, 'CONVERTED')).toBe(false);
    expect(canTransition(SOURCING_TRANSITIONS, 'APPROVED', 'CONVERTED')).toBe(true);
    expect(canTransition(SOURCING_TRANSITIONS, 'NEGOTIATION', 'APPROVED')).toBe(false);
  });
  it('recognises the same home written differently, but not a different unit', () => {
    const home = { locationId: 'loc_kilimani', estate: 'Riverside Apartments', unit: 'B-4', bedrooms: 2, propertyType: 'APARTMENT' as const };
    const key = (o: object) => sourcingDedupKeys({ ...home, ...o }).find((k) => k.startsWith('home:'));
    expect(key({ estate: 'riverside  apts', unit: 'b4' })).toBe(key({}));
    expect(key({ unit: 'B-5' })).not.toBe(key({}));
    expect(sourcingDedupKeys({ ...home, estate: null })).toEqual([]);
  });
  it('lists everything that still blocks approval', () => {
    const checks = emptySourcingChecks();
    const o = { checks, terms: null, askingPriceMinor: null, possibleDuplicates: [{ kind: 'property' as const, id: 'p', reason: 'x' }], duplicateResolution: null };
    expect(approvalBlockers(o)).toHaveLength(7);
    for (const c of Object.values(checks)) c.status = 'PASSED';
    const terms = { commissionBps: 500, commissionFixedMinor: null, referralFeeMinor: null, note: null, recordedBy: 'u', at: '' };
    expect(approvalBlockers({ checks, terms, askingPriceMinor: 1, possibleDuplicates: [], duplicateResolution: null })).toEqual([]);
  });
});

describe('marketing', () => {
  it('never publishes, sends or activates work that was not approved', () => {
    for (const s of ['DRAFT', 'IN_REVIEW'] as const) {
      expect(canTransition(CAMPAIGN_TRANSITIONS, s, 'ACTIVE')).toBe(false);
      expect(canTransition(POST_TRANSITIONS, s, 'PUBLISHED')).toBe(false);
      expect(canTransition(EMAIL_TRANSITIONS, s, 'SENDING')).toBe(false);
    }
  });
  it('classifies where a visitor came from without guessing', () => {
    expect(acquisitionType(null)).toBe('UNKNOWN');
    expect(acquisitionType(none)).toBe('UNKNOWN');
    expect(acquisitionType({ ...none, utmSource: 'facebook', utmMedium: 'paid-social' })).toBe('PAID');
    expect(acquisitionType({ ...none, utmSource: 'email', utmMedium: 'email' })).toBe('EMAIL');
    expect(acquisitionType({ ...none, referrerHost: 'www.google.com' })).toBe('ORGANIC');
    expect(acquisitionType({ ...none, referrerHost: 'blog.example' })).toBe('REFERRAL');
  });
  it('tags links and keeps the page’s own filters', () => {
    const q = new URLSearchParams(trackedPath({ code: 'jan', landingPath: '/properties?bedrooms=2' }, 'FACEBOOK', { paid: true, content: 'a' }).split('?')[1]);
    expect(Object.fromEntries(q)).toEqual({ bedrooms: '2', utm_source: 'facebook', utm_medium: 'paid-social', utm_campaign: 'jan', utm_content: 'a' });
  });
  it('accepts proof of publication only from the right platform', () => {
    expect(isPlatformUrl('FACEBOOK', 'https://www.facebook.com/p/1')).toBe(true);
    for (const u of ['https://facebook.com.evil.example/p', 'http://facebook.com/p', 'https://notfacebook.com/p', 'nonsense']) expect(isPlatformUrl('FACEBOOK', u)).toBe(false);
  });
});

describe('commission', () => {
  it('rounds to whole cents and must be approved before it is paid', () => {
    expect(commissionAmount(10_000_001, 333)).toBe(333_000);
    expect(canTransition(COMMISSION_TRANSITIONS, 'PENDING', 'PAID')).toBe(false);
    expect(canTransition(COMMISSION_TRANSITIONS, 'PAID', 'VOID')).toBe(false);
  });
});
