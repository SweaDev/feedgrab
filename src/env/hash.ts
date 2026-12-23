/** FNV-1a 32-bit hash. */
export function fnv1a32(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic short hash: FNV-1a 32 → base36, padded to 7 characters. */
export function hashString(str: string): string {
  return fnv1a32(str).toString(36).padStart(7, '0');
}

/** Characters of one 32-bit hash part in base 36. */
export const HASH_PART = 7;

/**
 * 96-bit hash for ids that must stay apart in large sets: `hashString(str)`, so it starts with the
 * short hash of the same text, then a second hash that mixes differently (cyrb, 2 × 32 bits).
 * Deterministic, not cryptographic. 21 characters.
 */
export function longHash(str: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  const part = (h: number) => (h >>> 0).toString(36).padStart(HASH_PART, '0');
  return hashString(str) + part(b) + part(a);
}
