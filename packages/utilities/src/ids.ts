const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function randomChars(n: number): string {
  const bytes = new Uint8Array(n);
  globalThis.crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return s;
}

/** Prefixed, sortable-ish identifiers, e.g. pay_LX3K9...; time component first for rough ordering. */
export function newId(prefix: string): string {
  const time = Date.now().toString(36).toUpperCase().padStart(9, '0');
  return `${prefix}_${time}${randomChars(12)}`;
}

/** Human-friendly listing reference, e.g. DE-7KQ4M2. */
export function newListingReference(): string {
  return `DE-${randomChars(6)}`;
}
