import { describe, expect, it } from 'vitest';
import { formatCompactMoney, maskMsisdn, normaliseKenyanMsisdn, overlaps, slugify, toMinorUnits, newId } from './index';

describe('normaliseKenyanMsisdn', () => {
  it.each([
    ['0712345678', '254712345678'],
    ['+254 712 345 678', '254712345678'],
    ['254112345678', '254112345678'],
    ['712345678', '254712345678'],
  ])('normalises %s', (input, expected) => expect(normaliseKenyanMsisdn(input)).toBe(expected));
  it.each(['12345', '0812345678', '+1 555 123 4567', ''])('rejects %s', (input) =>
    expect(normaliseKenyanMsisdn(input)).toBeNull(),
  );
  it('masks', () => expect(maskMsisdn('254712345678')).toBe('2547****5678'));
});

describe('money', () => {
  it('formats compact', () => {
    expect(formatCompactMoney(toMinorUnits(85_000))).toBe('KES 85K');
    expect(formatCompactMoney(toMinorUnits(24_500_000))).toBe('KES 24.5M');
  });
});

describe('slugify', () => {
  it('produces url-safe slugs', () => expect(slugify('3 Bed Apartment — Kilimani & Yaya')).toBe('3-bed-apartment-kilimani-and-yaya'));
});

describe('overlaps', () => {
  it('detects overlap', () => {
    expect(overlaps('2026-01-01T10:00:00Z', '2026-01-01T11:00:00Z', '2026-01-01T10:30:00Z', '2026-01-01T11:30:00Z')).toBe(true);
    expect(overlaps('2026-01-01T10:00:00Z', '2026-01-01T11:00:00Z', '2026-01-01T11:00:00Z', '2026-01-01T12:00:00Z')).toBe(false);
  });
});

describe('ids', () => {
  it('is prefixed and unique', () => {
    const a = newId('pay');
    expect(a.startsWith('pay_')).toBe(true);
    expect(a).not.toBe(newId('pay'));
  });
});
