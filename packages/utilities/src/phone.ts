/**
 * Normalise a Kenyan mobile number to the MSISDN format Daraja expects: 2547XXXXXXXX / 2541XXXXXXXX.
 * Returns null when the input is not a valid Kenyan mobile number.
 */
export function normaliseKenyanMsisdn(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, '').replace(/^\+/, '');
  let local: string;
  if (/^254[17]\d{8}$/.test(digits)) local = digits.slice(3);
  else if (/^0[17]\d{8}$/.test(digits)) local = digits.slice(1);
  else if (/^[17]\d{8}$/.test(digits)) local = digits;
  else return null;
  return `254${local}`;
}

/** Mask a phone number for display in logs and non-privileged views: 2547****5678 */
export function maskMsisdn(msisdn: string): string {
  if (msisdn.length < 8) return '****';
  return `${msisdn.slice(0, 4)}****${msisdn.slice(-4)}`;
}
