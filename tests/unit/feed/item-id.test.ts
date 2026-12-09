import { expect, test } from 'bun:test';
import { itemIdFor } from '../../../src/feed/item-id';
import { openFeed } from '../../../src/feed/unified-feed';
import { createProfile } from '../../../src/profile/profile';
import { parseHtml } from '../../../src/server';
import type { FeedDescriptor } from '../../../src/types';

const BASE = 'https://video.test/';
const html = `<main id="list">${[1, 2, 3]
  .map((n) => `<article><a href="/watch?v=${n}&pp=x&utm_source=y">Video number ${n}</a></article>`)
  .join('')}</main>`;

const descriptor = (over: Partial<FeedDescriptor>): FeedDescriptor => ({
  id: 'fd_t',
  container: { type: 'css', value: '#list' },
  item: { type: 'css', value: ':scope > article' },
  exclude: [],
  include: [],
  source: 'manual',
  confidence: 1,
  confirmed: true,
  ...over,
});

const feedIds = (d: FeedDescriptor) => {
  const doc = parseHtml(html, BASE);
  const feed = openFeed(doc, createProfile({ url: BASE, feeds: [d] }));
  const ids = feed.items().map((i) => i.id);
  feed.dispose();
  return ids;
};

test('itemIdFor gives a link the id a feed with that descriptor gives it', () => {
  const link = 'https://video.test/watch?v=1&pp=x&utm_source=y';
  for (const over of [{}, { permalinkParams: ['v'] }, { permalinkIgnore: ['pp'] }]) {
    const d = descriptor(over);
    expect(itemIdFor(link, { descriptor: d })).toBe(feedIds(d)[0]!);
  }
});

test('itemIdFor drops the host ignoreParams unless permalinkParams is set', () => {
  const a = itemIdFor('https://v.test/w?v=1&pp=2', { ignoreParams: ['pp'] });
  expect(a).toBe(itemIdFor('https://v.test/w?v=1'));
  const kept = itemIdFor('https://v.test/w?v=1&pp=2', {
    descriptor: { permalinkParams: ['v', 'pp'] },
    ignoreParams: ['pp'],
  });
  expect(kept).not.toBe(a);
  expect(itemIdFor('/w?v=1', { baseUrl: 'https://v.test/' })).toBe(
    itemIdFor('https://v.test/w?v=1'),
  );
  expect(itemIdFor('not a url')).toBeNull();
});
