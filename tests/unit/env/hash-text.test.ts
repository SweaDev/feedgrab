import { expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { fnv1a32, HASH_PART, hashString, longHash } from '../../../src/env/hash';
import { normalizeText, textLength } from '../../../src/env/text';

test('hash is stable', () => {
  expect(fnv1a32('')).toBe(0x811c9dc5);
  expect(fnv1a32('abc')).toBe(0x1a47e90b);
  expect(hashString('abc')).toBe((0x1a47e90b).toString(36).padStart(7, '0'));
  expect(hashString('abc')).toHaveLength(7);
  expect(hashString('abc')).toBe(hashString('abc'));
  expect(hashString('abd')).not.toBe(hashString('abc'));
});

test('normalizeText skips scripts/styles, collapses and truncates', () => {
  const win = new Window();
  const d = win.document as unknown as Document;
  d.body.innerHTML =
    '<div id="x">  Hello\n  <b>world</b><script>var a=1</script><style>.a{}</style> again </div>';
  const el = d.getElementById('x')!;
  expect(normalizeText(el)).toBe('Hello world again');
  expect(normalizeText(el, 5)).toBe('Hello');
  expect(textLength(el)).toBe(17);
});

test('longHash starts with hashString and stays the same across versions', () => {
  expect(longHash('abc')).toBe('07aigaz0y0biex07f9bbh');
  expect(longHash('L|https://x.test/é/日本')).toBe('11ll3eg0xd89850xg33sd');
  for (const s of ['', 'abc', 'L|https://x.test/1']) {
    expect(longHash(s)).toMatch(/^[0-9a-z]{21}$/);
    expect(longHash(s).slice(0, HASH_PART)).toBe(hashString(s));
  }
});

test('longHash tells apart texts that share the short hash', () => {
  const short = new Map<string, string>();
  const tails = new Set<string>();
  let shared = 0;
  for (let i = 0; i < 200_000; i++) {
    const s = `L|https://x.test/${Math.imul(i, 2654435761) >>> 0}/${i.toString(36)}`;
    const h = longHash(s);
    const other = short.get(hashString(s));
    if (other) {
      shared++;
      expect(longHash(other)).not.toBe(h);
    }
    short.set(hashString(s), s);
    tails.add(h.slice(HASH_PART));
  }
  expect(shared).toBeGreaterThan(0);
  // The part after the short hash has no collision of its own either.
  expect(tails.size).toBe(200_000);
});
