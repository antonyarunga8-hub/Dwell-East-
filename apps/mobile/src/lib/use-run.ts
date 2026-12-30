import { useState } from 'react';
import { Alert } from 'react-native';
import { errorMessage } from './session';

/** Run one change at a time. Shows the reason when it fails; resolves to whether it worked. */
export function useRun() {
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (id: string, fn: () => Promise<unknown>) => {
    setBusy(id);
    try { await fn(); return true; } catch (e) { Alert.alert('That did not work', errorMessage(e)); return false; } finally { setBusy(null); }
  };
  return { busy, run };
}
