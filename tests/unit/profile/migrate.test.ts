import { afterEach, expect, test } from 'bun:test';
import type { FeedgrabError } from '../../../src/errors';
import { migrate, migrations } from '../../../src/profile/migrate';
import { CURRENT_PROFILE_VERSION } from '../../../src/profile/schema';

afterEach(() => {
  for (const k of Object.keys(migrations)) delete migrations[Number(k)];
});

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as FeedgrabError).code;
  }
  return null;
};

test('a current profile passes unchanged', () => {
  const p = { version: CURRENT_PROFILE_VERSION, hostname: 'a.test', pathPattern: '/', feeds: [] };
  expect(migrate(p)).toBe(p);
});

test('bad shapes and versions are refused', () => {
  expect(code(() => migrate(null))).toBe('INVALID_PROFILE');
  expect(code(() => migrate([]))).toBe('INVALID_PROFILE');
  expect(code(() => migrate({ version: 0 }))).toBe('INVALID_PROFILE');
  expect(code(() => migrate({ version: CURRENT_PROFILE_VERSION + 1 }))).toBe(
    'UNSUPPORTED_PROFILE_VERSION',
  );
});

test('migrations run in steps from the profile version, each setting the next version', () => {
  const seen: number[] = [];
  migrations[1] = (p) => {
    seen.push(p.version as number);
    return { ...p, a: 1 };
  };
  migrations[2] = (p) => {
    seen.push(p.version as number);
    return { ...p, b: 2 };
  };
  expect(migrate({ version: 1 }, 3)).toEqual({ version: 3, a: 1, b: 2 });
  expect(migrate({ version: 2 }, 3)).toEqual({ version: 3, b: 2 });
  expect(seen).toEqual([1, 2, 2]);
});

test('a missing step is UNSUPPORTED_PROFILE_VERSION', () => {
  migrations[1] = (p) => p;
  expect(code(() => migrate({ version: 1 }, 3))).toBe('UNSUPPORTED_PROFILE_VERSION');
});
