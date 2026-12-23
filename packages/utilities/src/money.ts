/** All monetary values are stored as integer minor units (cents) to avoid floating point errors. */
export type CurrencyCode = 'KES' | 'USD';

export function toMinorUnits(amount: number): number {
  return Math.round(amount * 100);
}

export function fromMinorUnits(minor: number): number {
  return minor / 100;
}

export function formatMoney(minor: number, currency: CurrencyCode = 'KES', locale = 'en-KE'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: minor % 100 === 0 ? 0 : 2,
  }).format(fromMinorUnits(minor));
}

/** Compact price for cards, e.g. "KES 85K", "KES 24.5M". */
export function formatCompactMoney(minor: number, currency: CurrencyCode = 'KES'): string {
  const v = fromMinorUnits(minor);
  const fmt = (n: number) => (Number.isInteger(n) ? n.toString() : n.toFixed(1).replace(/\.0$/, ''));
  if (v >= 1_000_000) return `${currency} ${fmt(v / 1_000_000)}M`;
  if (v >= 1_000) return `${currency} ${fmt(v / 1_000)}K`;
  return `${currency} ${fmt(v)}`;
}
