import { expect, test } from 'bun:test';
import { createProfile, parseProfile, serializeProfile } from '../../../src/profile/profile';
import type { FeedDescriptor } from '../../../src/types';

const feed: FeedDescriptor = {
  id: 'fd_a',
  name: 'home-feed-1',
  container: { type: 'css', value: 'main' },
  item: { type: 'css', value: ':scope > article' },
  exclude: [],
  include: [],
  source: 'manual',
  confidence: 1,
  confirmed: true,
};
const url = 'https://example.com/';

test('a feed keeps its name through a profile', () => {
  const profile = createProfile({ url, feeds: [feed] });
  expect(profile.feeds[0]!.name).toBe('home-feed-1');
  expect(parseProfile(serializeProfile(profile)).feeds[0]!.name).toBe('home-feed-1');
});

test('a feed without a name stays without one; an empty name is refused', () => {
  const { name: _, ...plain } = feed;
  const s = serializeProfile(createProfile({ url, feeds: [plain] }));
  expect('name' in parseProfile(s).feeds[0]!).toBe(false);
  expect(() => parseProfile(s.replace('"id":"fd_a"', '"id":"fd_a","name":""'))).toThrow();
});
