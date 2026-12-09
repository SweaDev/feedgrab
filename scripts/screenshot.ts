// Renders docs/images/overlay.png: the overlay on a styled copy of the social-feed fixture.
// Run `bun run build` first. CHROMIUM_PATH picks a Chromium other than Playwright's own.
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const ORIGIN = 'https://chirp.example';
const OUT = 'docs/images/overlay.png';
const COLORS = ['#f97316', '#0ea5e9', '#a855f7', '#22c55e', '#e11d48', '#eab308'];

const STYLE = `
  body { margin: 0; font: 15px/1.45 system-ui, sans-serif; background: #f1f5f9; color: #0f172a; }
  .site-header { display: flex; gap: 24px; align-items: center; padding: 12px 32px;
    background: #fff; border-bottom: 1px solid #e2e8f0; position: sticky; top: 0; }
  .logo { font-weight: 800; font-size: 20px; color: #0ea5e9; text-decoration: none; }
  .main-nav a { margin-right: 16px; color: #475569; text-decoration: none; }
  .layout { display: grid; grid-template-columns: 200px 560px; gap: 32px; padding: 24px 32px; }
  .sidebar h2 { font-size: 14px; text-transform: uppercase; color: #64748b; }
  .trending { list-style: none; padding: 0; } .trending a { color: #0369a1; text-decoration: none; }
  .post { display: flex; gap: 12px; padding: 14px 16px; margin-bottom: 10px; background: #fff;
    border: 1px solid #e2e8f0; border-radius: 12px; }
  .avatar img { width: 42px; height: 42px; border-radius: 50%; }
  .author { font-weight: 600; color: #0f172a; text-decoration: none; }
  .text { margin: 4px 0 6px; } .permalink { color: #64748b; font-size: 13px; }
  a { color: #0369a1; }
`;

const html = (await readFile('tests/fixtures/social-feed.html', 'utf8')).replace(
  '</head>',
  `<style>${STYLE}</style></head>`,
);
const bundle = await readFile('dist/browser.global.js', 'utf8');

const browser = await chromium.launch(
  process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
);
const page = await browser.newPage({
  viewport: { width: 1320, height: 780 },
  deviceScaleFactor: 2,
  colorScheme: 'light',
});
await page.route(`${ORIGIN}/**`, (route) => {
  const url = new URL(route.request().url());
  const avatar = url.pathname.match(/^\/avatars\/(\w+)/)?.[1];
  if (avatar) {
    const fill = COLORS[avatar.charCodeAt(0) % COLORS.length];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 42 42"><rect width="42" height="42" fill="${fill}"/><text x="21" y="27" font-family="sans-serif" font-size="17" fill="#fff" text-anchor="middle">${avatar[0]?.toUpperCase()}</text></svg>`;
    return route.fulfill({ contentType: 'image/svg+xml', body: svg });
  }
  return route.fulfill({ contentType: 'text/html', body: html });
});
await page.goto(`${ORIGIN}/home`);
await page.addScriptTag({ content: bundle });
await page.evaluate(async () => {
  type FD = typeof import('../src/index') & typeof import('../src/overlay/index');
  const FD = (globalThis as unknown as { Feedgrab: FD }).Feedgrab;
  const proposals = await FD.detectFeeds(document);
  void FD.openOverlay(document, proposals);
});
await page.waitForSelector('[data-feedgrab-overlay]');
await page.waitForTimeout(400);
await mkdir('docs/images', { recursive: true });
await page.screenshot({ path: OUT });
await browser.close();
console.log(`wrote ${OUT}`);
