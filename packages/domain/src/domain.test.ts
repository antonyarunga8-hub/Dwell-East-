import { describe, expect, it } from 'vitest';
import {
  PROPERTY_TRANSITIONS, assertTransition, canTransition, rolesAllowedForPropertyTransition, isPubliclySearchable,
  LEAD_TRANSITIONS, scoreLead, leadDedupKey, routeLead, isLeadOverdue,
  findConflict, validateViewingTime,
  parseStkCallback, decideCallback, statusForResultCode, PAYMENT_TRANSITIONS,
  CMS_TRANSITIONS, isSafeHref,
  rulesForEvent, DEFAULT_AUTOMATION_RULES, executionKey,
  REFERENCE_LOCATIONS, matchLocations, FEATURED_SEARCH_NEIGHBOURHOODS, DomainError,
} from './index';

describe('property lifecycle', () => {
  it('allows the moderated publishing path', () => {
    expect(canTransition(PROPERTY_TRANSITIONS, 'DRAFT', 'PENDING_REVIEW')).toBe(true);
    expect(canTransition(PROPERTY_TRANSITIONS, 'PENDING_REVIEW', 'AVAILABLE')).toBe(true);
    expect(canTransition(PROPERTY_TRANSITIONS, 'AVAILABLE', 'RENTED')).toBe(true);
  });
  it('blocks skipping moderation and selling unapproved listings', () => {
    expect(canTransition(PROPERTY_TRANSITIONS, 'DRAFT', 'AVAILABLE')).toBe(false);
    expect(canTransition(PROPERTY_TRANSITIONS, 'PENDING_REVIEW', 'SOLD')).toBe(false);
    expect(canTransition(PROPERTY_TRANSITIONS, 'ARCHIVED', 'AVAILABLE')).toBe(false);
    expect(() => assertTransition('Property', PROPERTY_TRANSITIONS, 'DRAFT', 'SOLD')).toThrow(DomainError);
  });
  it('reserves approval for platform staff', () => {
    expect(rolesAllowedForPropertyTransition('PENDING_REVIEW', 'AVAILABLE')).not.toContain('AGENT');
    expect(rolesAllowedForPropertyTransition('AVAILABLE', 'RENTED')).toContain('AGENT');
  });
  it('only AVAILABLE is searchable', () => {
    expect(isPubliclySearchable('AVAILABLE')).toBe(true);
    for (const s of ['RENTED', 'SOLD', 'ARCHIVED', 'UNAVAILABLE', 'RESERVED'] as const) expect(isPubliclySearchable(s)).toBe(false);
  });
});

describe('locations', () => {
  it('contains all featured neighbourhoods with a county ancestor', () => {
    for (const name of FEATURED_SEARCH_NEIGHBOURHOODS) {
      const loc = REFERENCE_LOCATIONS.find((l) => l.name === name);
      expect(loc, name).toBeDefined();
      expect(loc!.path.length).toBe(2);
    }
  });
  it('matches aliases', () => {
    expect(matchLocations('yaya')[0]?.name).toBe('Kilimani');
    expect(matchLocations('kile')[0]?.name).toBe('Kileleshwa');
    expect(matchLocations('langata')[0]?.name).toBe("Lang'ata");
  });
});

describe('lead pipeline', () => {
  it('enforces transitions', () => {
    expect(canTransition(LEAD_TRANSITIONS, 'NEW', 'ASSIGNED')).toBe(true);
    expect(canTransition(LEAD_TRANSITIONS, 'NEW', 'CONVERTED')).toBe(false);
    expect(canTransition(LEAD_TRANSITIONS, 'CONVERTED', 'LOST')).toBe(false);
  });
  it('scores leads with documented rules', () => {
    const r = scoreLead({ hasPhone: true, hasEmail: true, emailVerified: false, messageLength: 120, requestedViewing: true, enquiryCount: 1, budgetWithinListingRange: null, source: 'WEB_ENQUIRY' });
    expect(r.score).toBe(55);
    expect(r.band).toBe('WARM');
    expect(r.matchedRuleIds).toEqual(['has_phone', 'has_email', 'detailed_message', 'requested_viewing']);
  });
  it('dedups by phone then email', () => {
    expect(leadDedupKey({ phone: '254712345678', email: 'A@b.com' })).toBe('phone:254712345678');
    expect(leadDedupKey({ email: ' A@B.com ' })).toBe('email:a@b.com');
    expect(leadDedupKey({})).toBeNull();
  });
});

describe('lead routing', () => {
  const agents = [
    { agentId: 'a1', agencyId: 'g1', active: true, acceptingLeads: true, openLeadCount: 5, lastAssignedAt: '2026-01-02T00:00:00Z' },
    { agentId: 'a2', agencyId: 'g1', active: true, acceptingLeads: true, openLeadCount: 1, lastAssignedAt: '2026-01-03T00:00:00Z' },
    { agentId: 'a3', agencyId: 'g2', active: true, acceptingLeads: true, openLeadCount: 0, lastAssignedAt: null },
    { agentId: 'a4', agencyId: 'g1', active: true, acceptingLeads: false, openLeadCount: 0, lastAssignedAt: null },
  ];
  it('routes to listing agent', () => {
    expect(routeLead({ listingAgentId: 'a1', listingAgencyId: 'g1', strategy: 'LISTING_AGENT', fallback: 'ROUND_ROBIN' }, agents)).toMatchObject({ kind: 'AGENT', agentId: 'a1' });
  });
  it('falls back within the same agency only', () => {
    const d = routeLead({ listingAgentId: 'a4', listingAgencyId: 'g1', strategy: 'LISTING_AGENT', fallback: 'LEAST_OPEN_LEADS' }, agents);
    expect(d).toMatchObject({ kind: 'AGENT', agentId: 'a2' });
  });
  it('round robin picks least recently assigned', () => {
    expect(routeLead({ listingAgentId: null, listingAgencyId: 'g1', strategy: 'ROUND_ROBIN', fallback: 'ROUND_ROBIN' }, agents)).toMatchObject({ agentId: 'a1' });
  });
  it('queues when nobody is eligible', () => {
    expect(routeLead({ listingAgentId: null, listingAgencyId: 'g9', strategy: 'ROUND_ROBIN', fallback: 'ROUND_ROBIN' }, agents).kind).toBe('QUEUE');
  });
  it('detects overdue leads', () => {
    expect(isLeadOverdue('NEW', '2026-01-01T00:00:00Z', new Date('2026-01-01T02:00:00Z'), 60)).toBe(true);
    expect(isLeadOverdue('CONTACTED', '2026-01-01T00:00:00Z', new Date('2026-01-05T00:00:00Z'), 60)).toBe(false);
  });
});

describe('viewings', () => {
  const existing = [{ id: 'v1', startsAt: '2027-01-10T07:00:00Z', endsAt: '2027-01-10T07:45:00Z', status: 'CONFIRMED' as const }];
  it('detects double booking', () => {
    expect(findConflict(existing, '2027-01-10T07:30:00Z', '2027-01-10T08:15:00Z')?.id).toBe('v1');
    expect(findConflict(existing, '2027-01-10T07:45:00Z', '2027-01-10T08:30:00Z')).toBeNull();
    expect(findConflict([{ ...existing[0]!, status: 'CANCELLED' }], '2027-01-10T07:30:00Z', '2027-01-10T08:15:00Z')).toBeNull();
  });
  it('validates notice and hours', () => {
    const now = new Date('2027-01-09T06:00:00Z');
    expect(validateViewingTime('2027-01-10T07:00:00Z', now)).toBeNull(); // 10:00 EAT
    expect(validateViewingTime('2027-01-10T16:00:00Z', now)).toMatch(/08:00/); // 19:00 EAT
    expect(validateViewingTime('2027-01-09T07:00:00Z', now)).toMatch(/notice/);
  });
});

describe('payments', () => {
  const success = {
    Body: { stkCallback: { MerchantRequestID: 'm1', CheckoutRequestID: 'ws_CO_1', ResultCode: 0, ResultDesc: 'The service request is processed successfully.',
      CallbackMetadata: { Item: [{ Name: 'Amount', Value: 1500 }, { Name: 'MpesaReceiptNumber', Value: 'TLK1ABC2DE' }, { Name: 'TransactionDate', Value: 20270110101010 }, { Name: 'PhoneNumber', Value: 254712345678 }] } } },
  };
  it('parses success callbacks', () => {
    const p = parseStkCallback(success)!;
    expect(p.checkoutRequestId).toBe('ws_CO_1');
    expect(p.mpesaReceiptNumber).toBe('TLK1ABC2DE');
    expect(p.amount).toBe(1500);
  });
  it('rejects malformed callbacks', () => {
    expect(parseStkCallback({})).toBeNull();
    expect(parseStkCallback({ Body: { stkCallback: { ResultCode: 0 } } })).toBeNull();
  });
  it('maps result codes and fails closed', () => {
    expect(statusForResultCode(0)).toBe('SUCCESSFUL');
    expect(statusForResultCode(1032)).toBe('CANCELLED');
    expect(statusForResultCode(1037)).toBe('EXPIRED');
    expect(statusForResultCode(9999)).toBe('FAILED');
  });
  const pending = { status: 'PENDING' as const, amountMinor: 150_000, msisdn: '254712345678' };
  it('credits only matching amounts with a receipt', () => {
    expect(decideCallback(pending, parseStkCallback(success)!)).toMatchObject({ action: 'APPLY', to: 'SUCCESSFUL' });
    expect(decideCallback({ ...pending, amountMinor: 100_000 }, parseStkCallback(success)!)).toMatchObject({ action: 'FLAG' });
  });
  it('ignores duplicates after a terminal state', () => {
    expect(decideCallback({ ...pending, status: 'SUCCESSFUL' }, parseStkCallback(success)!).action).toBe('IGNORE_DUPLICATE');
  });
  it('flags late success after expiry', () => {
    expect(decideCallback({ ...pending, status: 'EXPIRED' }, parseStkCallback(success)!)).toMatchObject({ action: 'FLAG' });
  });
  it('never allows SUCCESSFUL to go back to PENDING', () => {
    expect(canTransition(PAYMENT_TRANSITIONS, 'SUCCESSFUL', 'PENDING')).toBe(false);
    expect(canTransition(PAYMENT_TRANSITIONS, 'INITIATED', 'SUCCESSFUL')).toBe(false);
  });
});

describe('cms', () => {
  it('requires review before publishing', () => {
    expect(canTransition(CMS_TRANSITIONS, 'DRAFT', 'PUBLISHED')).toBe(false);
    expect(canTransition(CMS_TRANSITIONS, 'IN_REVIEW', 'APPROVED')).toBe(true);
    expect(canTransition(CMS_TRANSITIONS, 'APPROVED', 'PUBLISHED')).toBe(true);
  });
  it('blocks unsafe links', () => {
    expect(isSafeHref('/properties')).toBe(true);
    expect(isSafeHref('https://example.com')).toBe(true);
    expect(isSafeHref('javascript:alert(1)')).toBe(false);
    expect(isSafeHref('//evil.example')).toBe(false);
    expect(isSafeHref('data:text/html,x')).toBe(false);
  });
});

describe('automation', () => {
  it('selects matching rules and builds stable execution keys', () => {
    const ev = { id: 'evt_1', type: 'viewing.completed' as const, occurredAt: '', actorUid: 'u', subject: { kind: 'viewing', id: 'v' }, data: {} };
    expect(rulesForEvent(DEFAULT_AUTOMATION_RULES, ev).map((r) => r.id)).toEqual(['rule_viewing_completed_follow_up']);
    expect(executionKey('r', 'e', 0)).toBe(executionKey('r', 'e', 0));
  });
});
