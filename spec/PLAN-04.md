# feedgrab 04: plan

Spec: `spec/SPEC-04.md`. Tasks: `spec/TASKS-04.md`. Notes: `spec/NOTES-04.md`. Every earlier rule (`AGENTS.md` hard rules) still applies.

## 1. Fixes (v0.13.1)
- `feed/ingest.ts`: `baseUrl = opts.url ?? feed.baseUrl` (`doc.baseURI` is always set, so the option was ignored).
- `feed/observer.ts`: a re-attached item's previous status is read before `evaluate`. `FeedState.placeholders` (written, never read) goes; `stats` keeps the last 100 batches.
- `env/dom.ts`: `hasLayout` caches only `true`. `IGNORED_TAGS` is a lowercase set compared with `localName`.
- `overlay/item-overlay.ts`: a blocking layer also calls `preventDefault` on `click`, `auxclick` and `dblclick`, so an item that is (or sits in) an `<a>` is not followed.
- `detect/detect.ts` exports `dedupeById`; `detect/llm-refine.ts` uses it on every path.
- `exclude/engine.ts`: a CSS include matches an element when `el.matches(sel)` or the selector evaluated relative to the item returns it.
- `detect/permalink.ts`: no samples falls back to `[root]`. Positional selectors (`selector/generate.ts`, `detect/permalink.ts`, `detect/structure.ts`) count over `parent.children` (what CSS counts).
- `profile/match.ts`: an unparsable URL matches no profile (`undefined`). `profile/profile.ts` and the overlay throw `FeedgrabError('INVALID_PROFILE')` for one; `overlay/open-overlay.ts` builds its state before it mounts anything.
- `types.ts`: `FeedDescriptor.include?: SelectorRule[]` (what the schema accepts).

## 2. Host APIs (v0.14.0)
```ts
// profile/match.ts: hostSpecificity(pattern, url): 2 exact, 1.5 `www.` + bare pattern, 1 `*.domain`
// feed/item-id.ts
function itemIdFor(url: string, opts?: { baseUrl?: string; descriptor?: Pick<FeedDescriptor,'permalinkParams'|'permalinkIgnore'>; ignoreParams?: readonly string[] }): string | null;
// content/kind.ts: CONTENT_KINDS, MEDIA_KINDS ('video'|'audio'|'pdf', NOTES T76)
// env/dom.ts: OVERLAY_ATTR = 'data-feedgrab-overlay'
// content/providers.ts: FILE_PROVIDER = 'file'; MediaProvider.label?; providerLabel(name)
// llm/contract.ts: parseLlmRequest(value: unknown): LlmRequest  (FeedgrabError 'LLM_BAD_REQUEST')
```
- `itemIdFor` keeps `permalinkParams` when set, else drops `permalinkIgnore` plus `ignoreParams`, then `permalinkId(canonicalUrl(...))`; `describePageItem` uses it.
- `providerLabel` returns the registered provider's `label`, else the built-in label (YouTube, Vimeo, Dailymotion, Spotify, SoundCloud, …), else the name.
- **`feedgrab-proxy-only` condition.** `scripts/build.ts` builds every ESM entry a second time into `dist/proxy/` with the IIFE's `run-model` stub. Each export (except `./server`, `./browser`, `./llm/providers`) gets `"feedgrab-proxy-only": "./dist/proxy/<entry>.js"` before `import`, sharing the same `.d.ts`. A host bundler that sets the condition gets one consistent tree (one `FeedgrabError` class) with no `ai` import outside `llm/structured`.

## 3. Hygiene, docs (v0.14.1)
- `env/num.ts` `round4`; `env/text.ts` `cleanText`; `selector/candidates.ts` (`quoted`, `ATTRS`, `selectorCandidates`); kind and field lists derived from `CONTENT_KINDS`/`FIELD_NAMES`. One `HEADING` (h1–h6).
- Dead code goes: `isHiddenRendered`, `itemId`, pass-through re-exports. `browser.ts` takes `VERSION` from the core. `server.ts` re-exports `server/parse.ts`.
- Classifier: its retry timer is cleared by `dispose`; failed verdicts aren't cached.
- Tests for `extractArticle`, the `run-model` stub, the `migrate` step loop; `fixtures.test.ts` pairs every top-level fixture with its `.expected.json`.
- CI runs `check-size`; `release.yml` sets up Node 24 and pins Bun; `package.json` `engines`.
- `AGENTS.md` source map lists every module; README is short, with `docs/API.md`, `docs/LLM.md`, `docs/DEVELOPMENT.md` and `docs/images/overlay.png`.

## Releases
| Tag | Contents |
|---|---|
| v0.13.1 | §1, tests |
| v0.14.0 | §2, README, tests |
| v0.14.1 | §3 |

## Public API
03 exports plus, in the core: `itemIdFor`, `CONTENT_KINDS`, `MEDIA_KINDS`, `OVERLAY_ATTR`, `FILE_PROVIDER`, `providerLabel`; in `feedgrab/llm`: `parseLlmRequest`. `MediaProvider.label`. The `feedgrab-proxy-only` export condition.

## Decisions
