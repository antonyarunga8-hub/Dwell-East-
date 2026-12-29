'use client';

import { fmtMoneyMinor } from '@/lib/site';

export interface Results {
  leads: number; qualified: number; viewings: number; converted: number; ownerOpportunities: number; spendMinor: number; revenueMinor: number;
  costPerLeadMinor: number | null; costPerQualifiedLeadMinor: number | null; costPerCustomerMinor: number | null; returnOnSpend: number | null;
}
const cost = (v: number | null) => (v == null ? '—' : fmtMoneyMinor(v));

/** A dash means there is not enough recorded data to work the figure out. */
export function ResultCards({ r }: { r: Results }) {
  const cards: [string, string | number][] = [
    ['Leads', r.leads], ['Qualified', r.qualified], ['Asked for a viewing', r.viewings], ['Customers', r.converted], ['Owner enquiries', r.ownerOpportunities],
    ['Recorded spend', fmtMoneyMinor(r.spendMinor)], ['Commission earned', fmtMoneyMinor(r.revenueMinor)], ['Cost per lead', cost(r.costPerLeadMinor)], ['Cost per qualified lead', cost(r.costPerQualifiedLeadMinor)], ['Cost per customer', cost(r.costPerCustomerMinor)],
    ['Earned per shilling spent', r.returnOnSpend == null ? '—' : `KSh ${r.returnOnSpend.toFixed(2)}`],
  ];
  return <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">{cards.map(([k, v]) => <div key={k} className="card p-4"><dt className="text-sm text-muted">{k}</dt><dd className="mt-1 text-xl font-extrabold">{v}</dd></div>)}</dl>;
}
