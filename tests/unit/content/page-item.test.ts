import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describePageItem } from '../../../src/content/page-item';
import { detectFeeds } from '../../../src/detect/detect';
import { canonicalUrl } from '../../../src/detect/permalink';
import { checkDescriptor } from '../../../src/feed/check';
import { permalinkId, shortItemId } from '../../../src/feed/item-id';
import { createProfile } from '../../../src/profile/profile';
import { parseHtml } from '../../../src/server';
import type { SiteProfile } from '../../../src/types';
import { FIXTURES, loadFixture } from '../../helpers/dom';
import { domSnapshot } from '../../helpers/snapshot';

const FEED_URL = 'https://blog.test/blog';

/** blog-list as the host's feed page at /blog. */
async function blogProfiles(): Promise<{ profiles: SiteProfile[]; feedDoc: Document }> {
  const feedDoc = loadFixture('blog-list', FEED_URL);
  const [d] = await detectFeeds(feedDoc);
  const feed = createProfile({ url: FEED_URL, feeds: [d!] });
  return { profiles: [feed], feedDoc };
}

const article = (url: string) =>
  parseHtml(readFileSync(join(FIXTURES, 'pages', 'page-article.html'), 'utf8'), url);

test('a feed page of the host is a feed, with the feed that shows items there', async () => {
  const { profiles, feedDoc } = await blogProfiles();
  const before = domSnapshot(feedDoc);
  const page = describePageItem(feedDoc, FEED_URL, { profiles });
  const d = profiles[0]!.feeds[0]!;
  expect(page.role).toBe('feed');
  expect(page.feed).toEqual({
    descriptorId: d.id,
    type: checkDescriptor(feedDoc, d).type,
    items: checkDescriptor(feedDoc, d).items.length,
  });
  expect(page.url).toBe(FEED_URL);
  expect(page.id).toBe(permalinkId(FEED_URL));
  expect(domSnapshot(feedDoc)).toBe(before);
});

test("an item page gets the id the host's feed gives its link", async () => {
  const { profiles, feedDoc } = await blogProfiles();
  const d = profiles[0]!.feeds[0]!;
  const item = checkDescriptor(feedDoc, d).items.find((i) => i.permalink?.endsWith('/post-1'));
  expect(item).toBeDefined();
  const doc = article('https://blog.test/blog/post-1?utm_source=feed#comments');
  const page = describePageItem(doc, doc.URL, { profiles });
  expect(page.role).toBe('item');
  expect(page.id).toBe(item!.id);
  expect(page.ids[0]).toBe(item!.id);
  expect(page.feed).toBeUndefined();
  expect(page.content).toMatchObject({ kind: 'post', title: expect.stringContaining('canoe') });
});

test('ids follow each feed’s permalink rules, the canonical URL and ignoreParams', async () => {
  const doc = parseHtml(
    '<html><head><link rel="canonical" href="https://tube.test/watch?v=abc"></head><body><p>Hi</p></body></html>',
    'https://tube.test/watch?v=abc&pp=xyz&t=10',
  );
  const profile = createProfile({
    url: 'https://tube.test/',
    pathPattern: '/',
    feeds: [{ ...(await detectFeeds(loadFixture('video-grid')))[0]!, permalinkParams: ['v'] }],
  });
  const page = describePageItem(doc, doc.URL, { profiles: [profile], ignoreParams: ['pp'] });
  const keepV = permalinkId(canonicalUrl(doc.URL, doc.URL, ['v'])!);
  const dropPp = permalinkId(canonicalUrl(doc.URL, doc.URL, undefined, ['pp'])!);
  // The canonical URL keeps only v under either rule, so it adds no third id.
  expect(page.ids).toEqual([keepV, dropPp]);
  expect(keepV).toBe(permalinkId('https://tube.test/watch?v=abc'));
  expect(page.id).toBe(keepV);
  expect(page.url).toBe('https://tube.test/watch?v=abc');
});

test('plain pages: no profiles, other hosts, a website page of the host', async () => {
  const doc = article('https://blog.test/blog/post-1');
  expect(describePageItem(doc, doc.URL).role).toBe('page');
  const { profiles } = await blogProfiles();
  const other = article('https://elsewhere.test/a');
  expect(describePageItem(other, other.URL, { profiles }).role).toBe('page');
  const site = parseHtml(
    '<html><head><meta property="og:type" content="website"><title>About</title></head><body><p>About us</p></body></html>',
    'https://blog.test/about',
  );
  const about = describePageItem(site, site.URL, { profiles });
  expect(about.role).toBe('page');
  expect(about.ids).toEqual([permalinkId('https://blog.test/about')]);
});

test('describePageItem is deterministic and never throws on an odd URL', async () => {
  const { profiles } = await blogProfiles();
  const doc = article('https://blog.test/blog/post-2');
  expect(describePageItem(doc, doc.URL, { profiles })).toEqual(
    describePageItem(doc, doc.URL, { profiles }),
  );
  const bare = parseHtml('<html><body></body></html>', 'https://x.test/');
  expect(() => describePageItem(bare, 'not a url', { profiles })).not.toThrow();
});

test('a stale head gives the id of the URL given, and a provider page is still an item', () => {
  const url = 'https://www.youtube.com/watch?v=BBBBBBBBBBB';
  const old = 'https://www.youtube.com/watch?v=AAAAAAAAAAA';
  const html = `<html><head><title>New video - YouTube</title><link rel="canonical" href="${old}">
<meta property="og:type" content="video.other"><meta property="og:title" content="Old video">
</head><body><p>New video</p></body></html>`;
  const profiles = [createProfile({ url: 'https://www.youtube.com/', feeds: [] })];
  const page = describePageItem(parseHtml(html, url), url, { profiles });
  expect(page).toMatchObject({ role: 'item', url, id: permalinkId(url), ids: [permalinkId(url)] });
  expect(page.content.stale).toBe(true);
});

test('a stale head does not make a plain page an item through its og:type', () => {
  const url = 'https://blog.test/about';
  const html = `<html><head><title>About us</title><link rel="canonical" href="https://blog.test/post">
<meta property="og:type" content="article"><meta property="og:title" content="A post">
</head><body><p>About us</p></body></html>`;
  const profiles = [createProfile({ url: 'https://blog.test/', feeds: [] })];
  expect(describePageItem(parseHtml(html, url), url, { profiles }).role).toBe('page');
});

test("a bare-host site's profiles apply on its www host", async () => {
  const { profiles } = await blogProfiles();
  const url = 'https://www.blog.test/blog';
  const page = describePageItem(loadFixture('blog-list', url), url, { profiles });
  expect(page.role).toBe('feed');
  expect(page.feed?.descriptorId).toBe(profiles[0]!.feeds[0]!.id);
});

test('shortIds gives the short ids of the page', async () => {
  const { profiles, feedDoc } = await blogProfiles();
  const long = describePageItem(feedDoc, FEED_URL, { profiles });
  const short = describePageItem(feedDoc, FEED_URL, { profiles, shortIds: true });
  expect(short.id).toBe(permalinkId(FEED_URL, { shortIds: true }));
  expect(short.ids).toEqual(long.ids.map(shortItemId));
});
