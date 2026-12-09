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

test('overlayItem stays on its item in any layout, after the page changes it, with no scroll lag', async ({
  page,
}) => {
  await openFixture(page, 'social-feed');
  const result = await page.evaluate(async () => {
    const FD = (globalThis as unknown as PageGlobal).Feedgrab;
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    const header = document.createElement('div');
    header.setAttribute('style', 'position:sticky;top:0;height:40px;z-index:10;background:#000;');
    document.body.prepend(header);
    const feeds = await FD.detectFeeds(document);
    const feed = FD.openFeed(document, FD.createProfile({ url: location.href, feeds }));
    const items = feed.items().map((i) => i.element as HTMLElement);
    const [flex, grid, grows, appended, ranked] = items;
    flex!.style.cssText =
      'display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:180px;border:3px solid red;';
    grid!.style.cssText = 'display:grid;place-items:end;grid-template-columns:1fr 1fr;';
    grows!.style.cssText = 'height:120px;overflow:hidden;';
    const badge = document.createElement('span');
    badge.textContent = 'badge';
    badge.setAttribute('style', 'position:relative;z-index:5;background:#fff;');
    ranked!.prepend(badge);
    const layers = items.slice(0, 5).map((el) => ({ el, o: FD.overlayItem(el) }));
    // The page changes the items after the layers are on: no resize or scroll in between.
    const more = document.createElement('p');
    more.textContent = 'More text the site loaded later. '.repeat(20);
    grows!.prepend(more);
    const tail = document.createElement('div');
    tail.textContent = 'appended by the site';
    tail.style.height = '90px';
    appended!.append(tail);
    const off = () =>
      layers.map(({ el, o }) => {
        const r = el.getBoundingClientRect();
        const h = o.host.getBoundingClientRect();
        return [h.left - r.left, h.top - r.top, h.width - r.width, h.height - r.height].map((n) =>
          Math.round(n),
        );
      });
    const synced = off();
    await frame();
    const later = off();
    // Scroll step by step and read each time without waiting a frame.
    let drift = 0;
    for (let y = 0; y < 900; y += 75) {
      window.scrollTo(0, y);
      for (const d of off()) drift = Math.max(drift, ...d.map(Math.abs));
    }
    // Paint order: the layer above the item's own z-indexed badge, the header above the layer.
    // Hit testing skips layers that ignore the pointer, so this one takes it for the check.
    const rankedLayer = layers[4]!.o.host;
    rankedLayer.style.pointerEvents = 'auto';
    badge.scrollIntoView({ block: 'center' });
    const b = badge.getBoundingClientRect();
    const overBadge = document.elementFromPoint(b.left + 2, b.top + 2);
    window.scrollTo(0, ranked!.getBoundingClientRect().top + window.scrollY - 20);
    const r = ranked!.getBoundingClientRect();
    const underHeader = document.elementFromPoint(r.left + 5, 30);
    return {
      synced,
      later,
      drift,
      layerOverBadge: overBadge === rankedLayer,
      headerOverLayer: underHeader === header,
    };
  });
  const zero = Array.from({ length: 5 }, () => [0, 0, 0, 0]);
  expect(result.synced).toEqual(zero);
  expect(result.later).toEqual(zero);
  expect(result.drift).toBe(0);
  expect(result.layerOverBadge).toBe(true);
  expect(result.headerOverLayer).toBe(true);
});

test('a blocking overlayItem keeps hovers and clicks from the item; unblocked, they reach it', async ({
  page,
}) => {
  await openFixture(page, 'social-feed');
  const result = await page.evaluate(async () => {
    const FD = (globalThis as unknown as PageGlobal).Feedgrab;
    const feeds = await FD.detectFeeds(document);
    const feed = FD.openFeed(document, FD.createProfile({ url: location.href, feeds }));
    const item = feed.items()[0]!.element as HTMLElement;
    const link = document.createElement('a');
    link.href = '#followed';
    link.textContent = 'a link in the item';
    item.prepend(link);
    let itemClicks = 0;
    item.addEventListener('click', () => itemClicks++);
    const o = FD.overlayItem(item, { block: true });
    link.scrollIntoView({ block: 'center' });
    const r = link.getBoundingClientRect();
    const x = r.left + 3;
    const y = r.top + r.height / 2;
    const blockedHit = document.elementFromPoint(x, y) === o.host;
    (document.elementFromPoint(x, y) as HTMLElement).click();
    // Firefox follows a link's fragment after the click returns: wait before reading the hash.
    await new Promise((r) => setTimeout(r, 200));
    const blocked = { hash: location.hash, itemClicks };
    o.block(false);
    const openHit = document.elementFromPoint(x, y) === link;
    return { blockedHit, blocked, openHit };
  });
  expect(result.blockedHit).toBe(true);
  expect(result.blocked).toEqual({ hash: '', itemClicks: 0 });
  expect(result.openHit).toBe(true);
});

test('a blocking overlayItem on a link item follows no link; unblocked, it does', async ({
  page,
}) => {
  await openFixture(page, 'social-feed');
  const result = await page.evaluate(async () => {
    const FD = (globalThis as unknown as PageGlobal).Feedgrab;
    const feeds = await FD.detectFeeds(document);
    const feed = FD.openFeed(document, FD.createProfile({ url: location.href, feeds }));
    const item = feed.items()[0]!.element as HTMLElement;
    const link = document.createElement('a');
    link.href = '#followed';
    item.replaceWith(link);
    link.append(item);
    const o = FD.overlayItem(link, { block: true });
    link.scrollIntoView({ block: 'center' });
    const r = link.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    // Firefox follows a link's fragment after the click returns: wait before reading the hash.
    const settle = () => new Promise((r) => setTimeout(r, 200));
    const hit = document.elementFromPoint(x, y);
    (hit as HTMLElement).click();
    await settle();
    const blocked = { onLayer: hit === o.host, hash: location.hash };
    o.block(false);
    (document.elementFromPoint(x, y) as HTMLElement).click();
    await settle();
    return { blocked, after: location.hash };
  });
  expect(result.blocked).toEqual({ onLayer: true, hash: '' });
  expect(result.after).toBe('#followed');
});
