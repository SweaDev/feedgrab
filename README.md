<div align="center">

# feedgrab

**Find, understand and follow the feeds on any web page.**

Timelines, search results, product grids, article lists: feedgrab spots them, tells you what each
item is, and hands you one clean, de-duplicated stream that keeps up as the page scrolls.

[![Release](https://img.shields.io/github/v/release/SweaDev/feedgrab?sort=semver&color=2563eb)](https://github.com/SweaDev/feedgrab/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-16a34a)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Browser bundle](https://img.shields.io/badge/browser%20bundle-%E2%89%A4%20125%20KB-9333ea)
![Runs in](https://img.shields.io/badge/runs%20in-extensions%20%C2%B7%20headless%20%C2%B7%20server-d97706)

<img src="docs/images/overlay.png" alt="The feedgrab overlay outlining a feed's items on a page, with an ad marked as excluded, next to its confirm panel" width="860">

</div>

## Why feedgrab

Every site marks up its feed differently, and the markup changes without warning. feedgrab
finds repeating content by its structure instead of a hand-written scraper per site, and turns it
into data you can keep: plain-JSON profiles that survive re-renders, infinite scroll and redesigns
of class names.

- 🔎 **Detect** feeds automatically from the page's structure, optionally refined by an LLM; or
  from an element the user points at, or from CSS/XPath you type.
- ✅ **Confirm** the result in a drop-in Shadow-DOM overlay, or build your own picker with the
  headless helpers (suggestions with coverage, checks against a saved sample, a highlighter).
- 🔁 **Follow** one unified, de-duplicated feed that keeps up with infinite scroll or paginated
  pages, with a report per item: `kept`, `excluded` (and why) or `pending`.
- 🧠 **Understand** each item: post, image, video, audio or PDF, with typed attributes (title,
  author, date, text, images, playable media and its provider).
- 🚫 **Exclude** ads, promoted posts and injected widgets with built-in rules, your own selectors,
  or plain-language criteria for an LLM.
- 🔒 **Read-only by default:** detection, the overlay and iteration never touch the page. Nothing
  changes until you call a removal helper.

## Install

feedgrab ships as a tarball on each [GitHub release](https://github.com/SweaDev/feedgrab/releases):

```sh
bun add https://github.com/SweaDev/feedgrab/releases/download/v0.14.0/feedgrab-0.14.0.tgz
```

`npm i <same URL>` works too. Optional peers, only for what you use: `happy-dom` (server
parsing), `@mozilla/readability` (article extraction) and an [AI SDK provider](docs/LLM.md) for
LLM features.

## 30-second tour

**In a browser extension's content script**: detect, confirm, then follow the feed on later visits.

```ts
import { detectFeeds, matchProfile, openFeed, removeItem } from 'feedgrab';
import { openOverlay } from 'feedgrab/overlay';

const profile = await openOverlay(document, await detectFeeds(document)); // the user confirms
await saveProfile(profile); // your storage: profiles are plain JSON

const feed = openFeed(document, matchProfile(location.href, await loadProfiles())!);
feed.on('item:added', (item) => {
  if (item.status === 'excluded') removeItem(item); // hide ads and promoted posts
  else console.log(item.content().kind, item.content().title, item.permalink);
});
```

**On a server**: parse fetched HTML, then page through results without duplicates.

```ts
import { createProfile, detectFeeds, openFeed } from 'feedgrab';
import { parseHtml } from 'feedgrab/server';

const url = 'https://example.com/list?page=1';
const doc = parseHtml(await (await fetch(url)).text(), url); // scripts never run
const feed = openFeed(doc, createProfile({ url, feeds: await detectFeeds(doc) }));
feed.ingest(await (await fetch(`${url}&page=2`)).text(), { url: `${url}&page=2` });
for (const item of feed.items()) console.log(item.id, item.status, item.content().title);
```

**In a headless browser**: inject the prebuilt `feedgrab/browser` bundle (a `Feedgrab` global)
with Playwright or Puppeteer, and call the same API in the page. See [LLM setup](docs/LLM.md) for
the headless and extension examples with an LLM.

## Entry points

| Import | For |
|---|---|
| `feedgrab` | Detection, profiles, the unified feed, content, exclusion and removal helpers |
| `feedgrab/overlay` | The confirm overlay, element picker, highlighter and per-item layers |
| `feedgrab/page` | Describe the page you have open: a feed, an item of one, or a plain page |
| `feedgrab/article` | The main article of a page (Readability) |
| `feedgrab/server` | `parseHtml` on happy-dom, for Bun and Node |
| `feedgrab/llm`, `feedgrab/llm/providers` | The host side of LLM features: models, providers and the request handler |
| `feedgrab/browser` | The prebuilt IIFE bundle for injecting into pages |

## Documentation

- [**API reference**](docs/API.md): concepts, every function, theming and the read-only guarantee.
- [**LLM setup**](docs/LLM.md): providers, `FD_LLM_*` configuration and keeping keys out of pages.
- [**Example extension**](examples/extension/README.md): a complete WXT extension (popup, options,
  background proxy, content script).
- [**Developing feedgrab**](docs/DEVELOPMENT.md): scripts, tests and releases.

## Built with feedgrab

[**Ghostify**](https://github.com/SweaDev/ghostify) is a browser extension that hides the feed
posts you're done with on any site, and keeps them to read later, snooze, filter and search.

## License

MIT © 2026 Fayaz Ahmed
