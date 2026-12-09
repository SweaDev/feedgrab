// Node smoke test: the built ESM entries import and run under Node (no Bun APIs).
import { readFileSync } from 'node:fs';
import { extractArticle } from '../dist/article.js';
import { createProfile, detectFeeds, openFeed } from '../dist/index.js';
import { describePage } from '../dist/page.js';
import { disposeDocument, parseHtml } from '../dist/server.js';

const url = 'https://fixture.test/social-feed';
const html = readFileSync(new URL('../tests/fixtures/social-feed.html', import.meta.url), 'utf8');
const doc = parseHtml(html, url);
const feeds = await detectFeeds(doc);
if (feeds.length === 0) {
  console.error('node-smoke: no feed detected');
  process.exit(1);
}
const feed = openFeed(doc, createProfile({ url, feeds }), { live: false });
const items = feed.items();
const count = (status) => items.filter((i) => i.status === status).length;
console.log(
  `node-smoke: ${feeds.length} feed(s), ${items.length} items (${count('kept')} kept, ${count('excluded')} excluded)`,
);
feed.dispose();
disposeDocument(doc);

const pageHtml = readFileSync(
  new URL('../tests/fixtures/pages/page-article.html', import.meta.url),
  'utf8',
);
const pageDoc = parseHtml(pageHtml, 'https://blog.test/canoe');
const described = describePage(pageDoc, pageDoc.URL);
const article = extractArticle(pageDoc);
if (described.kind !== 'post' || !article?.text) {
  console.error('node-smoke: page entries failed');
  process.exit(1);
}
console.log(`node-smoke: page ${described.kind}, article ${article.text.length} chars`);
disposeDocument(pageDoc);

// The proxy-only tree (export condition `feedgrab-proxy-only`) runs the same and refuses models.
const proxyCore = await import('../dist/proxy/index.js');
const proxyDoc = parseHtml(html, url);
const proxyFeeds = await proxyCore.detectFeeds(proxyDoc);
if (proxyFeeds.length !== feeds.length) {
  console.error('node-smoke: the proxy tree detects differently');
  process.exit(1);
}
const fakeModel = { specificationVersion: 'v4', provider: 'x', modelId: 'y', doGenerate() {} };
let refusal = '';
await proxyCore.detectFeeds(proxyDoc, { llm: fakeModel, onLlmError: (e) => (refusal = e.code) });
if (refusal !== 'LLM_MODEL_UNSUPPORTED_IN_BUNDLE') {
  console.error(`node-smoke: the proxy tree ran a model (${refusal || 'no error'})`);
  process.exit(1);
}
console.log(`node-smoke: proxy tree ok, models refused (${refusal})`);
disposeDocument(proxyDoc);
