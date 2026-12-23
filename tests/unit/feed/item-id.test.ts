import { expect, test } from 'bun:test';
import { checkDescriptor } from '../../../src/feed/check';
import { itemIdFor, permalinkId, shortItemId } from '../../../src/feed/item-id';
import { openFeed } from '../../../src/feed/unified-feed';
import { createProfile } from '../../../src/profile/profile';
import { parseHtml } from '../../../src/server';
import type { FeedDescriptor, FeedOptions } from '../../../src/types';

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

const feedIds = (d: FeedDescriptor, opts: FeedOptions = {}, page = html) => {
  const doc = parseHtml(page, BASE);
  const feed = openFeed(doc, createProfile({ url: BASE, feeds: [d] }), opts);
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

const plain = `<main id="list">${['First post, no link', 'Second post, no link']
  .map((t) => `<article>${t}</article>`)
  .join('')}</main>`;

test('shortIds gives the ids of 0.15, and a long id starts with them', () => {
  const d = descriptor({ permalinkParams: ['v'] });
  for (const page of [html, plain]) {
    const long = feedIds(d, {}, page);
    const short = feedIds(d, { shortIds: true }, page);
    expect(long).toHaveLength(page === html ? 3 : 2);
    for (const id of long) expect(id).toMatch(/^i_[0-9a-z]{21}$/);
    for (const id of short) expect(id).toMatch(/^i_[0-9a-z]{7}$/);
    expect(long.map(shortItemId)).toEqual(short);
    expect(short.map(shortItemId)).toEqual(short);
  }
});

test('every way to get an id takes shortIds', () => {
  const url = 'https://video.test/watch?v=1';
  const short = permalinkId(url, { shortIds: true });
  // The id 0.15.1 gave this link.
  expect(short).toBe('i_1976532');
  const d = descriptor({ permalinkParams: ['v'] });
  expect(itemIdFor(url, { descriptor: d, shortIds: true })).toBe(short);
  const doc = parseHtml(html, BASE);
  expect(checkDescriptor(doc, d, { shortIds: true }).items[0]?.id).toBe(short);
  expect(checkDescriptor(doc, d).items[0]?.id).toBe(permalinkId(url));
});
