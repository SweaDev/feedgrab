# LLM setup

LLM features are optional: without a backend, feedgrab runs on its heuristics alone, and `llm-text` rules never match. See the [API reference](API.md) for every function named here.

## Configuration

LLM features are optional and use the [Vercel AI SDK](https://ai-sdk.dev). Configuration comes from
`.env` (see `.env.example`) or from a runtime `LlmConfig`:

```sh
FD_LLM_PROVIDER=ollama   # ollama | openai | openrouter | gemini
FD_LLM_MODEL=            # required to enable LLM features; no default
FD_LLM_BASE_URL=         # optional (Ollama: http://localhost:11434/v1, OpenRouter: https://openrouter.ai/api/v1)
FD_LLM_API_KEY=          # not needed for Ollama
```

- **Server/headless**: `createModelFromEnv(allProviders)` reads `process.env`.
- **Extensions**: values are inlined at build time (dev builds only; an inlined API key ends up in
  the bundle, so distributed builds should take keys from a settings page). Ollama must allow
  extension origins: `OLLAMA_ORIGINS="chrome-extension://*,moz-extension://*" ollama serve`.
- Only compact DOM skeletons and item text (truncated) are sent. The text is escaped and
  presented to the model as data, so a post can't pose as another item or as an instruction. Text rules are classified in
  batches and cached by text hash.

## Extensions: keep keys out of the page

The content script gets a proxy backend that sends each request to the background, which holds the model. Bundlers that set the `feedgrab-proxy-only` export condition then leave the AI SDK out of the content script entirely (see [Entry points](API.md#entry-points)).

```ts
import { createLlmProxy, detectFeeds, matchProfile, openFeed, removeItem } from 'feedgrab';
import { openOverlay } from 'feedgrab/overlay';

// The page never holds API keys: LLM calls go to the background.
const llm = createLlmProxy(async (req) => {
  const reply = await browser.runtime.sendMessage({ type: 'fd:llm', req });
  if (!reply.ok) throw new Error(reply.error.message);
  return reply.res;
});

// 1. First visit: detect, let the user confirm, store the profile yourself.
const proposals = await detectFeeds(document, { llm });
const profile = await openOverlay(document, proposals, { llm });
await saveProfile(profile); // your storage

// 2. Later visits: match a stored profile and act on each item.
const match = matchProfile(location.href, await loadProfiles());
if (match) {
  const feed = openFeed(document, match, { llm });
  for await (const item of feed) {
    if (item.status === 'excluded') removeItem(item); // hide (default) or { mode: 'detach' }
  }
}
```

In the background service worker:

```ts
import { createModel, handleLlmRequest, readEnvConfig } from 'feedgrab/llm';
import { allProviders } from 'feedgrab/llm/providers';

const model = createModel(readEnvConfig(import.meta.env)!, allProviders);
browser.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== 'fd:llm') return;
  handleLlmRequest(msg.req, model).then(
    (res) => sendResponse({ ok: true, res }),
    (e) => sendResponse({ ok: false, error: { code: e.code, message: e.message } }),
  );
  return true;
});
```

A complete WXT example (popup, options page, background proxy, content script) lives in
[`examples/extension`](../examples/extension/README.md).

## Headless browsers


```ts
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createModelFromEnv, handleLlmRequest } from 'feedgrab/llm';
import { allProviders } from 'feedgrab/llm/providers';

const model = createModelFromEnv(allProviders); // FD_LLM_* from the environment
const page = await (await chromium.launch()).newPage();
await page.exposeFunction('fdLlm', (req: unknown) => handleLlmRequest(req, model));
await page.goto('https://example.com/feed');
await page.addScriptTag({ path: fileURLToPath(import.meta.resolve('feedgrab/browser')) });

const items = await page.evaluate(async () => {
  const llm = Feedgrab.createLlmProxy((req) => window.fdLlm(req));
  const feeds = await Feedgrab.detectFeeds(document, { llm });
  const feed = Feedgrab.openFeed(document, Feedgrab.createProfile({ url: location.href, feeds }), { llm });
  // ...scroll the page from Playwright; the observer picks up new items...
  return feed.items().map((i) => ({ id: i.id, status: i.status }));
});
```

The IIFE bundle only accepts the proxy form of an LLM backend. Passing a `LanguageModel` inside the
page throws `LLM_MODEL_UNSUPPORTED_IN_BUNDLE`.

## Validating requests

A request that crossed a context boundary (a runtime message, an HTTP body) is untrusted. `handleLlmRequest` validates it, and `parseLlmRequest(value)` does the same on its own (throws `LLM_BAD_REQUEST`), for a host that routes requests before handling them.
