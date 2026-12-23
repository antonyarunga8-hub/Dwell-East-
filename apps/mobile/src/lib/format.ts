import type { PublicProperty } from '@dwell-east/contracts';

export const money = (minor: number, currency = 'KES') => new Intl.NumberFormat('en-KE', { style: 'currency', currency, maximumFractionDigits: 0 }).format(minor / 100);
export const priceLabel = (p: Pick<PublicProperty, 'priceMinor' | 'currency' | 'pricePeriod'>) => `${money(p.priceMinor, p.currency)}${p.pricePeriod === 'MONTH' ? ' / month' : ''}`;
export const dateTime = (iso: string) => new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' }).format(new Date(iso));
export const humanise = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');
