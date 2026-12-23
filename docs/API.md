# feedgrab API

The full reference. The [README](../README.md) has the short tour; LLM setup is in [LLM.md](LLM.md).

## Entry points

| Import | Contents |
|---|---|
| `feedgrab` | Core: detection, profiles, unified feed, removal helpers, `createLlmProxy` |
| `feedgrab/overlay` | `openOverlay`, `pickElement`, `createHighlighter`, `overlayItem`, `DEFAULT_THEME`, `DARK_THEME`, `themeToCss` |
| `feedgrab/server` | `parseHtml`, `disposeDocument` (happy-dom) |
| `feedgrab/llm` | `handleLlmRequest`, `parseLlmRequest`, `createModel`, `createModelFromEnv`, `readEnvConfig`, `DEFAULT_BASE_URLS`, `LlmConfigSchema` |
| `feedgrab/llm/providers` | `allProviders` (statically imports the four provider packages) |
| `feedgrab/page` | `describePage`: an item's own page (fetched by you) as typed content; `describePageItem`: the page you have open as a feed, an item of a feed or a plain page, with the ids your feeds give it |
| `feedgrab/article` | `extractArticle`: the page's main article (needs `@mozilla/readability`) |
| `feedgrab/browser` | Prebuilt IIFE exposing a `Feedgrab` global (core + overlay) |

Bundlers that set the **`feedgrab-proxy-only`** export condition get the same entries (`feedgrab`, `/overlay`, `/llm`, `/page`, `/article`) without the AI SDK model runner: pages that only pass `createLlmProxy` backends stay free of the `ai` package, and a `LanguageModel` backend there fails with `LLM_MODEL_UNSUPPORTED_IN_BUNDLE`. With Vite (or WXT): `resolve: { conditions: ['feedgrab-proxy-only', ...defaultClientConditions] }`.

## Core concepts

- **FeedDescriptor**: one feed as serializable data: an optional `name` for people (yours; feedgrab
  only keeps it), a `container` selector (may match several
  containers), an `item` selector evaluated **relative to each container** (generated selectors look
  like `:scope > article`), `exclude`/`include` rules, `source`, `confidence`, `confirmed`, and an
  optional `permalink` selector (relative to the item) for the link that identifies each item, and
  optional `permalinkParams`: the query parameters that identify it (e.g. `['v']` for YouTube's
  `watch?v=…&pp=…`; `[]` drops the query) or, when that's unset, optional `permalinkIgnore`: extra
  parameters to drop besides the tracking ones (e.g. `['pp']`, set by a host for every feed of a
  site), and an optional `structure`: the parts a well-formed
  item has (see below).
- **Item structure**: `structure.parts` are item-relative selectors (time link, heading, image,
  action bar, …), each `required` or optional. Items missing a required part are `excluded` with
  reason kind `structure`, so ads and header rows that share the item selector are reported but
  real items without, say, a thumbnail are not. Build it with `suggestStructure(items, { reference })`
  from an item the user chose (parts most items have are suggested as required), let the user
  adjust it, and later use `findReferenceItem(items, structure)` to start from the item most like
  the one they chose.
- **Content**: `item.content()` returns `{ kind, title?, author?, publishedAt?, text?, html?,
  images, media?, confidence }`. `kind` is `post`, `image`, `video`, `audio` or `pdf`. Posts and
  images carry their content (`html` has scripts, styles, embeds, forms and event handlers removed
  and URLs made absolute; **sanitize it before rendering**). Video, audio and PDF items carry only
  playable attributes in `media` (`url` of a direct file with `mime`, or `embedUrl` of a provider
  player with `provider`/`providerId`, plus `poster`, `duration`, size); feedgrab never downloads
  media. Known providers (YouTube, Vimeo, Dailymotion, Spotify, SoundCloud) are resolved from
  page, share and embed links (`resolveProvider(url)`); add more with `registerProvider`.
  `descriptor.content = { type, fields? }` declares the feed's type (a single kind sets every
  item's kind) and optional **field rules**: per attribute (`title`, `text`, `html`, `author`,
  `publishedAt`, `image`, `mediaUrl`, `embedUrl`, `poster`, `duration`) an item-relative
  `selector` and where to read it (`source`: `text`, `html` or `attr`, with `attr`). Rules win over
  the heuristics; unset attributes fall back to them. `checkDescriptor(doc, descriptor)` reports
  the feed's type and the share of each kind.
- **SiteProfile**: every descriptor for one page type, keyed by `hostname` + `pathPattern`
  (`*` = one segment, `**` = any number, `post-*` = wildcard within a segment).
  `matchProfile(url, profiles)` picks the most specific match. Profiles are plain JSON
  (`serializeProfile` / `parseProfile`, which validates and migrates by `version`). **You** store them.
- **Unified feed**: items of every feed (and of ingested pages) in document order, de-duplicated by a
  stable id (canonical permalink, else text hash). The canonical permalink drops the hash and sorts
  the query; it keeps only `permalinkParams` when set, else drops tracking parameters (`utm_*`, `fbclid`, …) and `permalinkIgnore`. The permalink is the descriptor's `permalink`
  link when it finds one, else the first `rel=bookmark`/`u-url`/`itemprop=url` link, link with a
  `<time>`, heading link, or the deepest link, and is exposed as `item.permalink`. Each `FeedItem` has `content()` (see Content), `status`, `reasons`
  (rule id, origin `builtin`/`user`/`llm`, criteria and confidence for LLM rules), `parts` (sub-elements
  matched by `part` rules), `connected`, `rescuedBy`, and `sourceUrl` for ingested pages.
- **Statuses**: `kept`, `excluded`, or `pending` (waiting for an LLM verdict; shown, but don't act on
  it yet). Events: `item:added`, `item:updated` (status change), `item:removed`, `feed:lost`
  (layout changed, so detect again), `feed:error`.
- **Precedence**: user selector rules (rank 3) > LLM-proposed rules and LLM text verdicts (2) >
  built-ins (1); within a rank, more specific selectors win. An `include` rule rescues an item from an
  equally or less specific exclusion.

## Functions and constants

| Function | Entry | Description |
|---|---|---|
| `detectFeeds(doc, opts?)` | core | Propose feeds (heuristic, optional LLM refine). Never throws for LLM errors (`onLlmError`). |
| `inspectFromElement(el, { minItems? })` | core | Walk up from any element to the nearest repeating group. |
| `detectFromSelector(doc, { container?, item? })` | core | Build a descriptor from CSS/XPath selectors. |
| `suggestPermalinks(items, baseUrl, { reference? })` | core | Rank an item's links (default `items[0]`) as permalink candidates (`{ selector, url, text, score, params }`), checked against the other items. |
| `suggestPermalinkParams(items, baseUrl, sel?)` | core | Query parameters of the items' permalinks (`{ name, value, coverage, uniqueness }`), to choose `permalinkParams` from. |
| `canonicalUrl(href, baseUrl, keep?, drop?)` | core | The canonical permalink ids are based on (hash dropped, query sorted, `keep` only, else no tracking or `drop` params), or null. |
| `itemIdFor(url, { baseUrl?, descriptor?, ignoreParams?, shortIds? })` | core | The id a feed gives an item linking to `url`, under a descriptor's `permalinkParams`/`permalinkIgnore` and your ignored params; `null` for a non-URL. Find a stored item from a link or an open page. |
| `permalinkId(url, { shortIds? })` | core | The item id for a canonical permalink, e.g. to re-key stored items after `permalinkParams`/`permalinkIgnore` change. |
| `shortItemId(id)` | core | The short id (as before 0.16) of the item with this long id. See [Item ids](#item-ids). |
| `captureSample(doc, descriptor, { items?, maxBytes?, maxText?, reference? })` | core | Small stripped HTML copy of some of a feed's items (default 2, 20 KB) to check edited selectors offline: the reference item (given, else the one `findReferenceItem` picks for the descriptor's `structure`) plus the first ones. |
| `suggestStructure(items, { reference?, requiredCoverage?, maxParts? })` | core | Parts of a well-formed item (`{ selector, required, label, coverage, text }`), to save as `descriptor.structure` after the user adjusts them. |
| `matchStructure(item, structure)` | core | `{ ok, missing, optional }`: whether an item has every required part. |
| `findReferenceItem(items, structure)` | core | Index of the first item with every required part and the most optional ones, or -1. |
| `checkDescriptor(doc, descriptor, { baseUrl?, builtinExclusions?, shortIds? })` | core | Dry run on a page or saved sample: `{ items, withLink, matchingStructure, kinds, type }`. Read-only. |
| `generateSelector(el, { root? })` | core | Robust CSS selector for any element: unique in the document, or relative to `root` (`:scope …`, first match is `el`) for permalinks, parts and field rules. |
| `providerLabel(name)` / `FILE_PROVIDER` | core | A provider's display name (`youtube` → `YouTube`, a registered provider's `label`, else the name); the `provider` of a direct media file. |
| `CONTENT_KINDS` / `MEDIA_KINDS` / `OVERLAY_ATTR` | core | Every item kind in order; the playable `MediaInfo` kinds; the attribute on every node feedgrab adds (`data-feedgrab-overlay`). |
| `resolveProvider(url)` / `registerProvider(provider)` | core | Media provider, id, kind and embed URL of a page/share/embed link, or the kind and mime type of a direct media file; register more providers (returns an unregister function). |
| `describeFeed(doc, descriptor, { baseUrl?, reference? })` | core | What a feed holds: `{ type, detected, kinds, fields, items, reference }`; per attribute the reference item's `value`, its `coverage` across items and whether a field rule set it. |
| `suggestFields(items, { baseUrl, reference?, max? })` | core | Candidate field rules per attribute (`{ field, rule, coverage, value }`), ranked by coverage, for a picker. |
| `fieldRuleFor(field, el, item, items, baseUrl)` | core | Turns an element the user picked in `item` into the field rule that works across `items` (or null when it can't hold the field). |
| `contentField(content, field)` / `FIELD_NAMES` | core | One attribute of `item.content()` as a string; every attribute in report order. |
| `structureCoverage(items, structure?)` / `partCoverage(items, part)` / `partText(item, part)` | core | How many items have every required part, or one part; a part's short text. |
| `validateSelector(doc, sel)` | core | `{ valid, count, error? }`; never throws. |
| `matchSelector(doc, sel, { root? })` | core | Matched elements, plus `boxes` when the page has layout. |
| `openFeed(doc, profile, opts?)` | core | Open the `UnifiedFeed`: `items()`, `iterate()`, `for await`, `on/off/once`, `ingest()`, `dispose({ restore? })`. |
| `removeItem(item, { mode? })` / `removeParts(item, { mode? })` | core | `'hide'` (default) or `'detach'`; returns `{ restore(): boolean }`. |
| `createProfile({ url, pathPattern?, feeds })` | core | Profile for a page type. |
| `matchProfile(url, profiles)` | core | Most specific profile, or `undefined` (also for a non-URL). A bare host (`dev.to`) also matches its `www.` host, below an exact `www.dev.to` profile. |
| `serializeProfile(p)` / `parseProfile(s)` | core | Stable JSON / validated + migrated parse. |
| `createLlmProxy(send)` | core | Page-side LLM backend that forwards requests and validates responses. |
| `registerXPathEngine(engine)` | core | XPath fallback for DOMs without `document.evaluate`. |
| `BUILTIN_RULES`, `CURRENT_PROFILE_VERSION`, `FeedgrabError`, `VERSION` | core | Constants and the error class (`code`, `details`). |
| `openOverlay(doc, proposals, opts?)` | overlay | Confirm/edit UI with a draggable, collapsible panel (`title`, `position`, `onMove`); resolves with a `SiteProfile`. |
| `pickElement(doc, { filter?, signal? })` | overlay | Let the user click an element. |
| `createHighlighter(doc, layer)` | overlay | Outline page elements from a host's own shadow-root layer (`set`, `refresh`, `destroy`), without touching them. |
| `overlayItem(el, { attr?, block? })` | overlay | A host's own shadow-root layer inside an item (`host`, `root`, `sync`, `remove`, `block`, `back`, `filterMedia`): pure CSS, so it covers the item in any layout, scrolls with it, paints above the item's own parts, stays under the page's headers and menus, and ignores the pointer unless `block` is on (then the item can't be hovered or clicked through it, and presses stop at the layer; the host's own controls in it still work). While it is on, the item gets `position: relative` (if static) and `isolation: isolate`, and `display: block` when it is an inline holding blocks (an `<a>` around a card), so the layer covers it in every browser. `back(true)` makes the item opaque in the colour already seen behind it, so a `backdrop-filter` in the layer hides all of it on any page (see Veiling an item). `filterMedia('blur(6px)')` filters only its images, videos and embeds, and `filterMedia(null)` stops. feedgrab never reads it as content. |
| `DEFAULT_THEME` / `DARK_THEME` / `themeToCss(theme)` | overlay | Light and dark overlay themes, and the `--fd-*` CSS of a theme. |
| `describePage(doc, url)` | page | An item's own page as `ItemContent` plus `url` (canonical), `siteName` and `oembedUrl`: kind, title, author, date, text, images and playable media from JSON-LD, Open Graph/Twitter cards, page `video`/`audio`/PDF embeds and known providers. A head left over from another page (a single-page app moved on: its URL and title both disagree with the page's) is ignored and `stale: true` is set, so a host can fetch `url` and describe that instead. Never fetches. |
| `describePageItem(doc, url, { profiles?, ignoreParams?, shortIds? })` | page | The page a host has open as something to keep like a feed item: `role` (`feed` when a feed of the matching profile shows items there, `item` for a page of one item on a host with profiles, else `page`), `id` and `ids` (the `FeedItem.id`s the host's feeds would give a link to it, per descriptor permalink rules, for matching stored items), the canonical `url`, `feed` (descriptor, type, item count) and `content` (`describePage`). Read-only; never fetches. |
| `extractArticle(doc)` | article | The main article (`{ title, byline, siteName, html, text, excerpt, publishedAt }`) via Readability on a copy, or null. `html` is not sanitized. |
| `parseHtml(html, url?)` / `disposeDocument(doc)` | server | Parse HTML with happy-dom (no scripts, no resource loading). |
| `handleLlmRequest(req, model, opts?)` | llm | Host-side handler for proxied requests. |
| `parseLlmRequest(value)` | llm | Validate a request that crossed a context boundary (message, HTTP body); throws `LLM_BAD_REQUEST`. |
| `createModel(config, providers)` / `createModelFromEnv(providers, env?)` | llm | Build a `LanguageModel` from config (providers injected). |
| `readEnvConfig(env?)` | llm | Read `FD_LLM_*`; `null` when no model is set. |
| `allProviders` | llm/providers | Factories for ollama, openai, openrouter, gemini. |

## Item ids

`FeedItem.id` is a hash of the item's canonical permalink, or of its text when it has no link. It is
the same on every visit, so you can store it. Since 0.16 it has 96 bits (`i_` and 21 characters);
before, it had 32 (`i_` and 7 characters), short enough for two posts of a large library to share one.

A long id starts with the short id of the same item. If you stored short ids:

- pass `shortIds: true` wherever you get an id (`openFeed`, `checkDescriptor`, `itemIdFor`,
  `permalinkId`, `describePageItem`) to go on as before; or
- move to long ids: `permalinkId(url)` gives the new id of an item stored with its permalink, and
  `shortItemId(item.id)` finds the ones stored without, the next time a feed shows them.

## Overlay theming

```ts
openOverlay(document, proposals, {
  theme: {
    colors: { feed: '#2563eb', item: '#16a34a', excluded: '#dc2626', pending: '#d97706', part: '#9333ea' },
    outlineWidth: '2px',
    panelPosition: 'bottom-right',
    zIndex: 2147483646,
  },
  customCss: '.fd-panel { width: 400px; }',
});
```

`colorScheme` is `auto` by default: the panel and outlines follow the page's
`prefers-color-scheme`, using `DARK_THEME`'s colors in dark mode (colors you set win in both).
Pass `'light'` or `'dark'` to fix it. Each feed row shows the feed's content type (posts, videos,
mixed, …).

The theme becomes `--fd-*` custom properties on the shadow root's `:host`. The overlay lives in a
single `<div data-feedgrab-overlay>` with an open shadow root, draws outlines over the page,
and never changes feed nodes.

The panel's header drags it (or the arrow keys move it once the header has focus), and its button
collapses the panel so it stops covering items. Pass `title` for the header text, and `position`
with `onMove` to reopen it where the user last left it:

```ts
openOverlay(document, proposals, {
  title: 'Step 1 of 4 · Feeds',
  position: saved, // { left, top } in viewport px, kept inside the viewport
  onMove: (p) => save(p),
});
```

Clicking **Feed N** selects that feed, scrolls its first item to the top of the viewport (below a
fixed or sticky site header) and outlines it briefly.

## Veiling an item

A layer with a `backdrop-filter` doesn't hide its item on every page. The browser paints a filtered
copy of what is behind the layer over the original, so the original stays visible wherever the copy is
see-through. When an ancestor has `opacity`, `filter`, `mask`, `clip-path`, `mix-blend-mode`,
`will-change: opacity` or the like, the copy no longer includes the page's background, and text shows
through, sharp. `back(true)` makes the item opaque, so the layer hides all of it everywhere:

```ts
const layer = overlayItem(item.element, { block: true });
layer.root.innerHTML = '<div style="position:absolute;inset:0;backdrop-filter:blur(6px)"></div>';
layer.back(true); // blur everything
// or, without the backdrop-filter: layer.filterMedia('blur(6px)'); // blur media, text stays readable
layer.remove(); // the item is as it was
```

The backing is one flat colour: over a gradient or an image it can differ slightly from the page.
`filterMedia` misses images that a stylesheet sets as a background. Call `sync()` when the page
changed the item or its theme. `back` needs relative colours (Chromium 119, Firefox 128) when a
background is see-through.

## Read-only guarantee

Detection, the overlay, iteration, and `ingest` never change the page DOM. The test suite checks this
on every fixture by comparing DOM snapshots. The page changes only when **you** call
`removeItem`/`removeParts`, and `dispose({ restore: true })` undoes those removals, or
`overlayItem`, whose layer (a `<div data-feedgrab-overlay>`) feedgrab skips everywhere it reads
items, and whose `remove()` takes the layer away and puts back the item's inline styles.
