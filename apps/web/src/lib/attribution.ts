import type { AttributionInput } from '@dwell-east/validation';

/** What components/marketing/capture-attribution recorded for this visit. Undefined when storage is blocked. */
export function getAttribution(): AttributionInput | undefined {
  try {
    const s = window.sessionStorage.getItem('de_attribution');
    return s ? (JSON.parse(s) as AttributionInput) : undefined;
  } catch { return undefined; }
}
