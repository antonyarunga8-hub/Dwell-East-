'use client';

import { Input } from '@/components/ui';

export interface Period { from: string; to: string }
export const PeriodPicker = ({ value, onChange }: { value: Period; onChange: (p: Period) => void }) => (
  <div className="flex w-full items-center gap-2 text-sm sm:w-auto">
    <Input type="date" aria-label="From" className="min-w-0 flex-1 px-2 sm:w-auto sm:flex-none" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} />
    <span>to</span>
    <Input type="date" aria-label="To" className="min-w-0 flex-1 px-2 sm:w-auto sm:flex-none" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} />
  </div>
);
