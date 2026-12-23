import { describe, expect, it } from 'vitest';
import { enquiryInputSchema, propertySearchSchema, propertyInputSchema, cmsBlockSchema, paymentInitiateSchema, moderationDecisionSchema, activityInputSchema, cmsRedirectSchema } from './index';

describe('enquiry', () => {
  const base = { propertyId: 'prop_1', name: 'Wanjiku', message: 'Is this unit still available for January?', consentToContact: true as const };
  it('normalises phone and requires contact', () => {
    const r = enquiryInputSchema.parse({ ...base, phone: '0712 345 678' });
    expect(r.phone).toBe('254712345678');
    expect(enquiryInputSchema.safeParse(base).success).toBe(false);
  });
  it('rejects honeypot submissions', () => {
    expect(enquiryInputSchema.safeParse({ ...base, email: 'a@b.co', website: 'spam' }).success).toBe(false);
  });
  it('requires consent', () => {
    expect(enquiryInputSchema.safeParse({ ...base, email: 'a@b.co', consentToContact: false }).success).toBe(false);
  });
});

describe('search', () => {
  it('coerces query params and defaults', () => {
    const r = propertySearchSchema.parse({ minPrice: '50000', bedrooms: '2', amenities: 'PARKING,GYM' });
    expect(r).toMatchObject({ minPrice: 50000, bedrooms: 2, amenities: ['PARKING', 'GYM'], sort: 'newest', page: 1, pageSize: 12 });
  });
  it('rejects inverted price ranges and oversize pages', () => {
    expect(propertySearchSchema.safeParse({ minPrice: '9', maxPrice: '1' }).success).toBe(false);
    expect(propertySearchSchema.safeParse({ pageSize: '500' }).success).toBe(false);
  });
});

describe('property input', () => {
  const valid = {
    title: 'Two bedroom apartment in Kilimani', description: 'x'.repeat(100), listingType: 'RENT', propertyType: 'APARTMENT', price: 85000,
    pricePeriod: 'MONTH', bedrooms: 2, bathrooms: 2, furnishing: 'UNFURNISHED', locationId: 'loc_kilimani',
  };
  it('accepts a valid listing', () => expect(propertyInputSchema.safeParse(valid).success).toBe(true));
  it('enforces price period by listing type', () => expect(propertyInputSchema.safeParse({ ...valid, pricePeriod: 'TOTAL' }).success).toBe(false));
  it('requires image rights attestation', () => {
    const media = [{ id: 'm1', url: 'https://x.test/a.jpg', storagePath: 'p', width: 10, height: 10, alt: 'Living room', order: 0, rightsAttested: false }];
    expect(propertyInputSchema.safeParse({ ...valid, media }).success).toBe(false);
  });
});

describe('moderation', () => {
  it('requires a reason to reject', () => {
    expect(moderationDecisionSchema.safeParse({ decision: 'REJECT' }).success).toBe(false);
    expect(moderationDecisionSchema.safeParse({ decision: 'APPROVE' }).success).toBe(true);
  });
});

describe('payments', () => {
  it('requires a uuid idempotency key', () => {
    expect(paymentInitiateSchema.safeParse({ purpose: 'VIEWING_DEPOSIT', propertyId: 'p', phone: '0712345678', idempotencyKey: 'abc' }).success).toBe(false);
    expect(paymentInitiateSchema.safeParse({ purpose: 'VIEWING_DEPOSIT', propertyId: 'p', phone: '0712345678', idempotencyKey: '3f1c2a8e-4b5d-4e6f-9a7b-1c2d3e4f5a6b' }).success).toBe(true);
  });
});

describe('cms', () => {
  it('rejects script links in blocks', () => {
    expect(cmsBlockSchema.safeParse({ type: 'callToAction', heading: 'Hello', cta: { label: 'Go', href: 'javascript:alert(1)' } }).success).toBe(false);
  });
  it('rejects redirects of system paths', () => {
    expect(cmsRedirectSchema.safeParse({ fromPath: '/api/x', toPath: '/' }).success).toBe(false);
  });
  it('rejects unknown block types', () => {
    expect(cmsBlockSchema.safeParse({ type: 'html', html: '<script>' }).success).toBe(false);
  });
});

describe('activities', () => {
  it('does not allow forging system activities', () => {
    expect(activityInputSchema.safeParse({ type: 'PAYMENT', summary: 'paid' }).success).toBe(false);
    expect(activityInputSchema.safeParse({ type: 'CALL', summary: 'Called customer' }).success).toBe(true);
  });
});
