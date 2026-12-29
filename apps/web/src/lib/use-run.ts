'use client';

import { useCallback, useState } from 'react';
import { useToast } from '@/components/ui';
import { errorMessage, fieldErrorsOf } from './session';

/** Run a mutation once at a time: busy flag, field errors, a success or error toast. Resolves to whether it worked. */
export function useRun() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const run = useCallback(async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setErrors({});
    try { await fn(); toast(ok, 'success'); return true; }
    catch (e) { setErrors(fieldErrorsOf(e)); toast(errorMessage(e), 'error'); return false; }
    finally { setBusy(false); }
  }, [toast]);
  return { run, busy, errors, clearErrors: () => setErrors({}) };
}

const localDate = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(d);
/** Reporting periods as Nairobi calendar dates. */
export const lastDays = (n: number) => ({ from: localDate(new Date(Date.now() - (n - 1) * 86400_000)), to: localDate(new Date()) });
