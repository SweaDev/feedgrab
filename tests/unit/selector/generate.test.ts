import { describe, expect, test } from 'bun:test';
import { evaluateSelector } from '../../../src/selector/evaluate';
import {
  buildPathSelector,
  containerSelector,
  cssEscape,
  itemSelector,
  positionalPath,
} from '../../../src/selector/generate';
import { parseHtml } from '../../../src/server';
import { fixtureTruth, loadFixture } from '../../helpers/dom';

const FIXTURES = [
  'social-feed',
  'search-results',
  'product-grid',
  'blog-list',
  'two-feeds',
  'nested-feeds',
  'css-modules',
  'infinite-base',
  'paginated-1',
  'placeholder',
];

describe.each(FIXTURES)('%s', (name) => {
  const doc = loadFixture(name);
  const truth = fixtureTruth(doc);
  for (const [feed, container] of truth.feeds) {
    test(`selectors for ${feed}`, () => {
      const c = containerSelector(container);
      expect(evaluateSelector(c, doc)).toEqual([container]);
      const items = truth.items.filter((el) => el.closest('[data-fixture-feed]') === container);
      const i = itemSelector(container, items);
      const matched = evaluateSelector(i, container);
      for (const el of items) expect(matched).toContain(el);
      for (const sel of [c.value, i.value]) {
        expect(sel).not.toContain('data-fixture');
        expect(sel).not.toMatch(/css-1q2w3e|_[a-z]+_[0-9a-z]{5}_/);
      }
    });
  }
});

test('expected shapes', () => {
  const doc = loadFixture('social-feed');
  const timeline = doc.querySelector('.timeline')!;
  expect(containerSelector(timeline).value).toBe('.timeline');
  expect(itemSelector(timeline, Array.from(timeline.children)).value).toBe(':scope > article');
  const css = loadFixture('css-modules');
  expect(containerSelector(css.querySelector('[role=feed]')!).value).toBe('[role="feed"]');
});

test('S2 when sibling extras are many; wrapper case uses descendant form', () => {
  const doc = loadFixture('placeholder');
  const feed = doc.querySelector('.feed')!;
  const real = Array.from(feed.querySelectorAll('[data-fixture-item]'));
  expect(itemSelector(feed, real.slice(0, 2)).value).toBe(':scope > div.item');
  const main = doc.querySelector('main')!;
  expect(itemSelector(main, real).value).toBe(':scope div.item');
});

test('cssEscape and path selector', () => {
  expect(cssEscape('a.b')).toBe('a\\.b');
  expect(cssEscape('1a')).toBe('\\31 a');
  expect(cssEscape('-')).toBe('\\-');
  const doc = loadFixture('blog-list');
  const art = doc.querySelectorAll('article')[2]!;
  const path = buildPathSelector(art, doc.body);
  expect(doc.querySelector(path)).toBe(art);
});

test('a positional path counts an overlay host as CSS does', () => {
  const doc = parseHtml(
    '<div id="r"><p>a</p><div data-feedgrab-overlay></div><p>b</p></div>',
    'https://t.test/',
  );
  const root = doc.getElementById('r')!;
  const target = root.children[2]!;
  const sel = buildPathSelector(target, root);
  expect(evaluateSelector({ type: 'css', value: sel }, root)).toEqual([target]);
});

test('positionalPath leads from an item to one of its elements', () => {
  const doc = parseHtml(
    '<ul><li><a>1</a><b><a>2</a><a>3</a></b></li></ul><p>x</p>',
    'https://t.test/',
  );
  const item = doc.querySelector('li')!;
  const target = item.querySelectorAll('b a')[1]!;
  const path = positionalPath(item, target);
  expect(path).toBe(':scope > b:nth-of-type(1) > a:nth-of-type(2)');
  expect(evaluateSelector({ type: 'css', value: path as string }, item)).toEqual([target]);
  expect(positionalPath(item, item)).toBeNull();
  expect(positionalPath(item, doc.querySelector('p')!)).toBeNull();
});
