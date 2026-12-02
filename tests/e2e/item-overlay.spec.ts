import { expect, test } from '@playwright/test';
import { openFixture, type PageGlobal } from './helpers';

test('overlayItem covers the item, scrolls with it and stays under a sticky header', async ({
  page,
}) => {
  await openFixture(page, 'social-feed');
  const result = await page.evaluate(async () => {
    const FD = (globalThis as unknown as PageGlobal).Feedgrab;
    const header = document.createElement('div');
    header.setAttribute(
      'style',
      'position:fixed;top:0;left:0;right:0;height:60px;z-index:10;background:#000;',
    );
    document.body.append(header);
    document.body.style.paddingBottom = '3000px';
    const feeds = await FD.detectFeeds(document);
    const feed = FD.openFeed(document, FD.createProfile({ url: location.href, feeds }));
    const item = feed.items()[1]!.element as HTMLElement;
    item.style.padding = '7px 11px';
    const o = FD.overlayItem(item);
    const box = () => {
      const r = item.getBoundingClientRect();
      const h = o.host.getBoundingClientRect();
      return [h.left - r.left, h.top - r.top, h.width - r.width, h.height - r.height].map((n) =>
        Math.round(n),
      );
    };
    await new Promise((r) => requestAnimationFrame(r));
    const at = box();
    // Scroll the item halfway under the header, then read without waiting a frame.
    window.scrollTo(0, item.getBoundingClientRect().top + window.scrollY - 30);
    const scrolled = box();
    const r = item.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + 5, 30);
    const hit = document.elementsFromPoint(r.left + 5, 30);
    return { at, scrolled, headerOnTop: top === header, inItem: hit.includes(item) };
  });
  expect(result.at).toEqual([0, 0, 0, 0]);
  expect(result.scrolled).toEqual([0, 0, 0, 0]);
  expect(result.headerOnTop).toBe(true);
  expect(result.inItem).toBe(true);
});
