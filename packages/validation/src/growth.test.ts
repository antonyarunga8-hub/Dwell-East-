import { describe, expect, it } from 'vitest';
import { attributionSchema, campaignInputSchema, commissionActionSchema, manualLeadSchema, opportunityInputSchema, ownerEnquirySchema, periodSchema, postInputSchema, sourcingActionSchema, timeOffSchema } from './index';

const home = { listingType: 'RENT', propertyType: 'APARTMENT', locationId: 'loc_kilimani', bedrooms: 2, bathrooms: 1 };

describe('sourcing input', () => {
  const owner = { ...home, name: 'Test Owner', phone: '0712345678', role: 'OWNER', consentToContact: true };
  it('needs consent and blocks bots', () => {
    expect(ownerEnquirySchema.parse(owner).phone).toBe('254712345678');
    expect(ownerEnquirySchema.safeParse({ ...owner, consentToContact: false }).success).toBe(false);
    expect(ownerEnquirySchema.safeParse({ ...owner, website: 'spam' }).success).toBe(false);
  });
  it('needs a contact, and a name for referrals', () => {
    const o = { ...home, channel: 'PHONE', contact: { name: 'Test Owner', phone: '0712345678', role: 'OWNER' } };
    expect(opportunityInputSchema.safeParse(o).success).toBe(true);
    expect(opportunityInputSchema.safeParse({ ...o, contact: { name: 'Test Owner', role: 'OWNER' } }).success).toBe(false);
    expect(opportunityInputSchema.safeParse({ ...o, channel: 'AGENT_REFERRAL' }).success).toBe(false);
    expect(opportunityInputSchema.safeParse({ ...o, channel: 'OWNER_WEBSITE' }).success).toBe(false);
  });
  it('needs a real note for every check', () => {
    expect(sourcingActionSchema.safeParse({ action: 'CHECK', check: 'MANDATE', status: 'PASSED', note: 'ok' }).success).toBe(false);
  });
});

describe('marketing input', () => {
  const campaign = { name: 'January homes', code: 'jan-homes', objective: 'VIEWINGS', channels: ['EMAIL'], audience: 'Renters in Kilimani', budget: 0, startsOn: '2027-01-01', endsOn: '2027-01-31', landingPath: '/properties' };
  it('checks dates and keeps landing pages on this site', () => {
    expect(campaignInputSchema.safeParse(campaign).success).toBe(true);
    expect(campaignInputSchema.safeParse({ ...campaign, endsOn: '2026-12-31' }).success).toBe(false);
    for (const landingPath of ['https://evil.example', '//evil.example']) expect(campaignInputSchema.safeParse({ ...campaign, landingPath }).success).toBe(false);
  });
  it('applies each platform’s length limit', () => {
    const post = { platform: 'X', title: 'New homes', text: 'a'.repeat(281), scheduledFor: '2027-01-01T09:00:00+03:00' };
    expect(postInputSchema.safeParse(post).success).toBe(false);
    expect(postInputSchema.safeParse({ ...post, platform: 'FACEBOOK' }).success).toBe(true);
  });
  it('limits the size of attribution sent by the browser', () => {
    expect(attributionSchema.safeParse({ utmSource: 'a'.repeat(121) }).success).toBe(false);
  });
});

describe('staff input', () => {
  it('needs consent for a lead added by staff', () => {
    const r = manualLeadSchema.safeParse({ name: 'Test Person', phone: '0712345678', propertyId: 'prop_1', message: 'Asked about the flat', consentToContact: false });
    expect(r.success).toBe(false);
    expect(r.error!.issues.some((i) => i.path[0] === 'consentToContact')).toBe(true);
  });
  it('needs a reference before commission is marked paid', () => {
    expect(commissionActionSchema.safeParse({ action: 'MARK_PAID' }).success).toBe(false);
    expect(commissionActionSchema.safeParse({ action: 'MARK_PAID', paymentReference: 'BANK-1234' }).success).toBe(true);
  });
  it('rejects backwards and very long periods', () => {
    expect(periodSchema.safeParse({ from: '2026-12-02', to: '2026-12-01' }).success).toBe(false);
    expect(timeOffSchema.safeParse({ startsAt: '2026-12-02T09:00:00Z', endsAt: '2026-12-02T08:00:00Z' }).success).toBe(false);
    expect(timeOffSchema.safeParse({ startsAt: '2026-01-01T09:00:00Z', endsAt: '2026-06-01T08:00:00Z' }).success).toBe(false);
  });
});
