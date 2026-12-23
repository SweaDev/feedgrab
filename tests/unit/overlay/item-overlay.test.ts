import { expect, test } from 'bun:test';
import { detectFeeds } from '../../../src/detect/detect';
import { captureSample } from '../../../src/feed/sample';
import { openFeed } from '../../../src/feed/unified-feed';
import { backdropColor } from '../../../src/overlay/backing';
import { overlayItem } from '../../../src/overlay/item-overlay';
import { createProfile } from '../../../src/profile/profile';
import { parseHtml } from '../../../src/server/parse';
import { sigL2 } from '../../../src/signature/signature';
import { loadFixture } from '../../helpers/dom';
import { domSnapshot } from '../../helpers/snapshot';

const tick = () => new Promise((r) => setTimeout(r, 0));

async function socialFeed(live = false) {
  const doc = loadFixture('social-feed');
  const feeds = await detectFeeds(doc);
  const feed = openFeed(doc, createProfile({ url: doc.URL, feeds }), { live });
  return { doc, feeds, feed };
}

test('appends one marked host with an open shadow root; remove leaves the page as it was', async () => {
  const { doc, feed } = await socialFeed();
  const before = domSnapshot(doc);
  const el = feed.items()[0]!.element;
  const o = overlayItem(el, { attr: 'data-my-veil' });
  expect(el.lastElementChild).toBe(o.host);
  expect(o.host.hasAttribute('data-feedgrab-overlay')).toBe(true);
  expect(o.host.hasAttribute('data-my-veil')).toBe(true);
  expect(o.host.shadowRoot).toBe(o.root);
  expect(o.host.style.position).toBe('absolute');
  expect(o.host.style.zIndex).toBe('2147483647');
  expect(Number.parseFloat(o.host.style.top)).toBe(0);
  expect(Number.parseFloat(o.host.style.left)).toBe(0);
  expect(o.host.style.pointerEvents).toBe('none');
  expect((el as HTMLElement).style.position).toBe('relative');
  expect((el as HTMLElement).style.isolation).toBe('isolate');
  o.remove();
  expect(domSnapshot(doc)).toBe(before);
});

test('a positioned item keeps its position; its own inline values come back on remove', async () => {
  const { feed } = await socialFeed();
  const el = feed.items()[0]!.element as HTMLElement;
  el.style.setProperty('position', 'sticky');
  el.style.setProperty('isolation', 'auto', 'important');
  const o = overlayItem(el);
  expect(el.style.position).toBe('sticky');
  expect(el.style.isolation).toBe('isolate');
  o.remove();
  expect(el.style.isolation).toBe('auto');
  expect(el.style.getPropertyPriority('isolation')).toBe('important');
  expect(el.style.position).toBe('sticky');
});

test('an inline element holding blocks becomes a block while covered; inline ones stay', () => {
  const doc = parseHtml(
    '<style>a { display: inline }</style><main><a id="card" href="/p"><article><p>A post</p></article></a>' +
      '<a id="text" href="/q">a <b>link</b></a><div id="box"><p>x</p></div></main>',
    'https://example.com/',
  );
  const card = doc.getElementById('card')!;
  const o = overlayItem(card);
  expect(card.style.display).toBe('block');
  o.sync();
  expect(card.style.display).toBe('block');
  o.remove();
  expect(card.hasAttribute('style')).toBe(false);
  card.setAttribute('style', 'display: inline');
  overlayItem(card).remove();
  expect(card.getAttribute('style')).toBe('display: inline;');
  for (const id of ['text', 'box']) {
    const el = doc.getElementById(id)!;
    const k = overlayItem(el);
    expect(el.style.display).toBe('');
    k.remove();
  }
});

test('two layers on one item share its styles until the last is removed', async () => {
  const { feed } = await socialFeed();
  const el = feed.items()[0]!.element as HTMLElement;
  const a = overlayItem(el);
  const b = overlayItem(el);
  a.remove();
  a.remove();
  expect(el.style.position).toBe('relative');
  b.remove();
  expect(el.style.position).toBe('');
  expect(el.hasAttribute('style')).toBe(false);
});

test('a value the page set while the layer was on is kept on remove', async () => {
  const { feed } = await socialFeed();
  const el = feed.items()[0]!.element as HTMLElement;
  const o = overlayItem(el);
  el.style.setProperty('position', 'absolute');
  o.remove();
  expect(el.style.position).toBe('absolute');
  expect(el.style.isolation).toBe('');
});

test('sync puts back styles the page cleared', async () => {
  const { feed } = await socialFeed();
  const el = feed.items()[0]!.element as HTMLElement;
  const o = overlayItem(el);
  el.removeAttribute('style');
  o.sync();
  expect(el.style.position).toBe('relative');
  expect(el.style.isolation).toBe('isolate');
  o.remove();
  expect(el.hasAttribute('style')).toBe(false);
});

test('sync puts back a layer the page dropped; not after remove', async () => {
  const { feed } = await socialFeed();
  const el = feed.items()[1]!.element;
  const o = overlayItem(el);
  o.host.remove();
  o.sync();
  expect(o.host.parentNode === el).toBe(true);
  o.remove();
  o.sync();
  expect(o.host.isConnected).toBe(false);
});

test('feedgrab never reads overlay hosts as feed content', async () => {
  const { doc, feeds, feed } = await socialFeed();
  const items = feed.items();
  const sigs = items.map((i) => sigL2(i.element));
  const sample = captureSample(doc, feeds[0]!);
  for (const i of items) overlayItem(i.element);
  expect(items.map((i) => sigL2(i.element))).toEqual(sigs);
  expect(await detectFeeds(doc)).toEqual(feeds);
  expect(captureSample(doc, feeds[0]!)).toBe(sample);
  expect(items[0]!.content().html ?? '').not.toContain('data-feedgrab-overlay');
});

test('adding or removing overlays emits no feed events', async () => {
  const { feed } = await socialFeed(true);
  await tick();
  const events: string[] = [];
  feed.on('item:added', (i) => {
    events.push(`added:${i.id}`);
  });
  feed.on('item:updated', (i) => {
    events.push(`updated:${i.id}`);
  });
  feed.on('item:removed', (i) => {
    events.push(`removed:${i.id}`);
  });
  const layers = feed.items().map((i) => overlayItem(i.element));
  for (const l of layers) {
    l.back(true);
    l.filterMedia('blur(6px)');
  }
  await tick();
  for (const l of layers) l.remove();
  await tick();
  expect(events).toEqual([]);
});

test('a blocking layer takes the pointer and keeps presses from the page; hovers pass', async () => {
  const { feed } = await socialFeed();
  const el = feed.items()[0]!.element;
  const o = overlayItem(el, { block: true });
  const seen: string[] = [];
  for (const t of ['click', 'mousedown', 'pointerdown', 'pointerover'])
    el.addEventListener(t, () => seen.push(t));
  const control = el.ownerDocument.createElement('button');
  let pressed = 0;
  control.addEventListener('click', () => pressed++);
  o.root.append(control);
  const Ev = el.ownerDocument.defaultView!.Event;
  const fire = (t: string, at: EventTarget = o.host) =>
    at.dispatchEvent(new Ev(t, { bubbles: true, composed: true }));
  expect(o.host.style.pointerEvents).toBe('auto');
  for (const t of ['click', 'mousedown', 'pointerdown', 'pointerover']) fire(t);
  fire('click', control);
  expect(seen).toEqual(['pointerover']);
  expect(pressed).toBe(1);
  o.block(false);
  expect(o.host.style.pointerEvents).toBe('none');
  fire('click');
  expect(seen).toEqual(['pointerover', 'click']);
  o.remove();
});

const card = (style = '', page = 'background-color: rgb(15, 15, 15);') =>
  parseHtml(
    `<html><body style="${page}"><div id="item"${style && ` style="${style}"`}><img src="/a.png"><p>Title</p></div></body></html>`,
    'https://example.com/',
  );

test('back makes the item opaque in the colour behind it, and puts its style back', () => {
  const doc = card('color: red;');
  const el = doc.getElementById('item')!;
  const before = domSnapshot(doc);
  const o = overlayItem(el);
  o.back(true);
  expect(el.style.backgroundColor).toBe('rgb(15, 15, 15)');
  expect(el.style.getPropertyPriority('background-color')).toBe('important');
  // The page's theme changes under it.
  doc.body.style.backgroundColor = 'rgb(255, 255, 255)';
  o.sync();
  expect(el.style.backgroundColor).toBe('rgb(255, 255, 255)');
  o.back(false);
  expect(el.style.backgroundColor).toBe('');
  o.back(true);
  o.remove();
  doc.body.style.backgroundColor = 'rgb(15, 15, 15)';
  expect(domSnapshot(doc)).toBe(before);
});

test('back leaves an opaque item alone, and mixes a see-through background in', () => {
  const opaque = card('background-color: rgb(1, 2, 3)').getElementById('item')!;
  const a = overlayItem(opaque);
  a.back(true);
  expect(opaque.style.backgroundColor).toBe('rgb(1, 2, 3)');
  expect(opaque.style.getPropertyPriority('background-color')).toBe('');
  a.remove();
  expect(backdropColor(opaque, 'rgba(10, 20, 30, 0.25)')).toBe(
    'color-mix(in srgb, rgb(from rgba(10, 20, 30, 0.25) r g b / 1) 25%, rgb(15, 15, 15))',
  );
  expect(backdropColor(opaque, 'oklch(0.5 0.1 20 / 50%)')).toContain(' 50%, rgb(15, 15, 15))');
  expect(backdropColor(card('', '').getElementById('item')!, '')).toBe('Canvas');
});

test('back lasts until the last layer that asked for it is gone', () => {
  const el = card().getElementById('item')!;
  const a = overlayItem(el);
  const b = overlayItem(el);
  a.back(true);
  b.back(true);
  a.remove();
  expect(el.style.backgroundColor).toBe('rgb(15, 15, 15)');
  b.back(false);
  expect(el.style.backgroundColor).toBe('');
  b.remove();
});

test('filterMedia marks the item and shares one style, gone with the last filtered item', () => {
  const doc = card();
  const before = domSnapshot(doc);
  const el = doc.getElementById('item')!;
  const o = overlayItem(el);
  const p = overlayItem(doc.querySelector('p')!);
  const styles = () => doc.querySelectorAll('style[data-feedgrab-overlay]').length;
  o.filterMedia('blur(6px)');
  p.filterMedia('blur(2px)');
  expect(styles()).toBe(1);
  expect(el.hasAttribute('data-feedgrab-media')).toBe(true);
  expect(el.style.getPropertyValue('--fd-media-filter')).toBe('blur(6px)');
  p.remove();
  expect(styles()).toBe(1);
  // The page drops the style and the mark.
  doc.querySelector('style[data-feedgrab-overlay]')!.remove();
  el.removeAttribute('data-feedgrab-media');
  o.sync();
  expect(styles()).toBe(1);
  expect(el.hasAttribute('data-feedgrab-media')).toBe(true);
  o.filterMedia(null);
  expect(styles()).toBe(0);
  o.filterMedia('blur(1px)');
  o.remove();
  expect(domSnapshot(doc)).toBe(before);
});
