import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { type PageGlobal, ROOT } from './helpers';

/** What makes an ancestor a backdrop root, so the page's background isn't in a layer's backdrop. */
const TRIGGERS: Record<string, string> = {
  none: '',
  opacity: 'opacity: 0.99',
  'will-change': 'will-change: opacity',
  filter: 'filter: brightness(1)',
  'clip-path': 'clip-path: inset(0)',
  mask: 'mask-image: linear-gradient(#000, #000)',
  'mix-blend-mode': 'mix-blend-mode: screen',
};

const IMG = '<img id="img" alt="">';
const TEXT = '<div id="meta"><h3>A title that is long enough to wrap twice</h3>Some channel</div>';
const LAYOUTS: Record<string, string> = {
  // A horizontal video card: picture link, then text, as in a watch page's sidebar.
  card: `<div class="row"><a href="/v" class="pic">${IMG}</a>${TEXT}</div>`,
  contents: `<div style="display:contents"><div class="row">${IMG}${TEXT}</div></div>`,
  // The text is placed from the item itself, not from its parent.
  absolute: `<div style="height:20px">${IMG}<div style="position:absolute;left:300px;right:0;bottom:40px">${TEXT}</div></div>`,
  'blended child': `<div class="row">${IMG}${TEXT}</div><i style="position:absolute;right:0;bottom:0;width:20px;height:20px;background:#123;mix-blend-mode:screen"></i>`,
};

type Mode = 'plain' | 'back' | 'media';

async function open(page: Page, trigger: string, layout: string, mode: Mode) {
  await page.setContent(`<!doctype html><style>
    html { background: #0f0f0f } body { margin: 20px; color: #f1f1f1; font: 500 16px/22px Arial, sans-serif }
    h3 { margin: 0; font: inherit } #item { display: block; width: 500px; height: 170px }
    .row { display: flex; height: 100% } #img { display: block; width: 300px; height: 170px } #meta { flex: 1; padding-left: 12px }
  </style><div style="${trigger}"><section id="item">${layout}</section></div>`);
  await page.addScriptTag({ path: join(ROOT, 'dist/browser.global.js') });
  return page.evaluate(async (mode) => {
    const FD = (globalThis as unknown as PageGlobal).Feedgrab;
    const c = document.createElement('canvas');
    c.width = 300;
    c.height = 170;
    const ctx = c.getContext('2d')!;
    for (let x = 0; x < 300; x += 10) {
      ctx.fillStyle = x % 20 ? '#ffffff' : '#000000';
      ctx.fillRect(x, 0, 10, 170);
    }
    const img = document.querySelector<HTMLImageElement>('#img')!;
    img.src = c.toDataURL();
    await img.decode();
    const item = document.querySelector('#item')!;
    const before = item.outerHTML;
    const at = () => {
      const r = document.querySelector('#meta')!.getBoundingClientRect();
      return [r.x, r.y, r.width, r.height];
    };
    const o = FD.overlayItem(item);
    const unveiled = at();
    const filter = mode === 'media' ? 'none' : 'blur(6px)';
    o.root.innerHTML =
      `<div style="position:absolute;inset:0;backdrop-filter:${filter}"></div>` +
      '<b style="position:absolute;left:8px;top:8px;width:24px;height:24px;background:#fff"></b>';
    if (mode === 'back') o.back(true);
    if (mode === 'media') o.filterMedia('blur(6px)');
    const moved = JSON.stringify(at()) !== JSON.stringify(unveiled);
    const g = globalThis as unknown as { undo(): boolean };
    g.undo = () => {
      o.remove();
      return item.outerHTML === before && !document.querySelector('[data-feedgrab-overlay]');
    };
    return { moved };
  }, mode);
}

/** The strongest edge (second difference) in the text, the picture and the layer's control. */
async function sharpness(page: Page) {
  const shot = (await page.screenshot()).toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const { data, width } = ctx.getImageData(0, 0, c.width, c.height);
    const lum = (x: number, y: number) => {
      const i = (y * width + x) * 4;
      return (data[i]! + data[i + 1]! + data[i + 2]!) / 3;
    };
    const edge = (l: number, t: number, r: number, b: number) => {
      let max = 0;
      for (let y = Math.ceil(t); y < b; y++)
        for (let x = Math.ceil(l); x < r; x++)
          max = Math.max(max, Math.abs(2 * lum(x, y) - lum(x - 1, y) - lum(x + 1, y)));
      return Math.round(max);
    };
    const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    const m = box('#meta');
    const p = box('#img');
    return {
      text: edge(m.left + 12, m.top, m.right - 22, m.top + 66),
      picture: edge(p.left + 60, p.top + 30, p.right - 30, p.bottom - 30),
      control: edge(p.left + 2, p.top + 12, p.left + 40, p.top + 28),
    };
  }, shot);
}

const SHARP = 60;
const BLURRED = 40;
const undo = (page: Page) =>
  page.evaluate(() => (globalThis as unknown as { undo(): boolean }).undo());

/** Playwright's Firefox screenshots don't draw `backdrop-filter`: there, only its input is checked. */
const drawsBackdrop = (browserName: string) => browserName === 'chromium';

for (const [name, trigger] of Object.entries(TRIGGERS)) {
  test(`back: a backdrop filter hides the whole item (${name})`, async ({ page, browserName }) => {
    for (const [l, layout] of Object.entries(LAYOUTS)) {
      expect(await open(page, trigger, layout, 'back'), l).toEqual({ moved: false });
      expect(
        await page.evaluate(
          () => getComputedStyle(document.querySelector('#item')!).backgroundColor,
        ),
        l,
      ).toBe('rgb(15, 15, 15)');
      const s = await sharpness(page);
      if (drawsBackdrop(browserName)) {
        expect(s.text, l).toBeLessThan(BLURRED);
        expect(s.picture, l).toBeLessThan(BLURRED);
      }
      expect(s.control, l).toBeGreaterThan(SHARP);
      expect(await undo(page), l).toBe(true);
    }
  });

  test(`filterMedia: only the picture is filtered (${name})`, async ({ page }) => {
    for (const [l, layout] of Object.entries(LAYOUTS)) {
      expect(await open(page, trigger, layout, 'media'), l).toEqual({ moved: false });
      const s = await sharpness(page);
      expect(s.text, l).toBeGreaterThan(SHARP);
      expect(s.picture, l).toBeLessThan(BLURRED);
      expect(s.control, l).toBeGreaterThan(SHARP);
      expect(await undo(page), l).toBe(true);
    }
  });
}

test('without back, text shows through under a backdrop root', async ({ page, browserName }) => {
  test.skip(!drawsBackdrop(browserName), 'screenshots without backdrop-filter');
  await open(page, TRIGGERS['will-change']!, LAYOUTS.card!, 'plain');
  const s = await sharpness(page);
  expect(s.text).toBeGreaterThan(SHARP);
  expect(s.picture).toBeLessThan(BLURRED);
});

test('back mixes see-through backgrounds, in any colour space, to what is seen', async ({
  page,
}) => {
  await page.setContent(
    '<body style="background:rgb(0,0,0)"><div style="background:oklch(1 0 0 / 0.5)"><p id="item" style="background:rgba(255,0,0,0.5)">x</p></div></body>',
  );
  await page.addScriptTag({ path: join(ROOT, 'dist/browser.global.js') });
  const rgb = await page.evaluate(() => {
    const FD = (globalThis as unknown as PageGlobal).Feedgrab;
    const el = document.querySelector('#item')!;
    FD.overlayItem(el).back(true);
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.fillStyle = getComputedStyle(el).backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    return [...ctx.getImageData(0, 0, 1, 1).data];
  });
  for (const [i, v] of [191, 64, 64, 255].entries())
    expect(Math.abs(rgb[i]! - v)).toBeLessThanOrEqual(2);
});

test('filterMedia reaches media added later, and items in a shadow root', async ({ page }) => {
  await page.setContent('<main id="host"></main>');
  await page.addScriptTag({ path: join(ROOT, 'dist/browser.global.js') });
  const filters = await page.evaluate(() => {
    const FD = (globalThis as unknown as PageGlobal).Feedgrab;
    const root = document.querySelector('#host')!.attachShadow({ mode: 'open' });
    root.innerHTML = '<article><p>Text</p></article>';
    const item = root.querySelector('article')!;
    const o = FD.overlayItem(item);
    o.filterMedia('blur(6px)');
    item.insertAdjacentHTML(
      'afterbegin',
      '<picture><img></picture><video></video><div style="background-image:url(a.png)"></div>',
    );
    const of = (s: string) => getComputedStyle(item.querySelector(s)!).filter;
    return [
      of('picture'),
      of('img'),
      of('video'),
      of('div'),
      of('p'),
      getComputedStyle(o.host).filter,
    ];
  });
  expect(filters).toEqual(['none', 'blur(6px)', 'blur(6px)', 'blur(6px)', 'none', 'none']);
});
