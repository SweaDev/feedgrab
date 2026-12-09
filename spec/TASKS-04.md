# feedgrab 04: tasks

Spec: `spec/SPEC-04.md`. Plan: `spec/PLAN-04.md` (cited by section). Notes: `spec/NOTES-04.md`. Each phase ends in a tag; see `AGENTS.md` Git and releases.

## Phase U — Fixes (v0.13.1)

- [x] **T65 — `ingest` keeps `openFeed`'s `baseUrl`**
  - Depends: none
  - Read: PLAN §1
  - Files: `src/feed/ingest.ts`, `tests/unit/feed/ingest.test.ts`
  - Accept: an ingested chunk with relative links, on a feed opened with `baseUrl`, gives the ids the first scan gives; `bun run check` passes.
  - Commit: `fix(feed): ingest resolves links against openFeed's baseUrl (T65)`
- [x] **T66 — Live feeds: true `prevStatus`, no leaks**
  - Depends: none
  - Read: PLAN §1
  - Files: `src/feed/observer.ts`, `src/feed/unified-feed.ts`, `tests/unit/feed/observer.test.ts`
  - Accept: a re-attached item whose status changed reports the old one as `prevStatus`; no placeholder set; `stats` holds at most 100 entries; `bun run check` passes.
  - Commit: `fix(feed): re-attached items report their previous status, no placeholder or stats growth (T66)`
- [x] **T67 — `hasLayout` and ignored tags**
  - Depends: none
  - Files: `src/env/dom.ts`, `tests/unit/env/dom.test.ts`
  - Accept: a document measured before layout is measured again later; `svg`/`path`/`script` are ignored by `localName` in HTML and XHTML; `bun run check` passes.
  - Commit: `fix(env): hasLayout re-measures until a page lays out; ignored tags by localName (T67)`
- [x] **T68 — A blocking layer follows no link**
  - Depends: none
  - Files: `src/overlay/item-overlay.ts`, `tests/e2e/item-overlay.spec.ts`, `tests/fixtures/e2e/*` as needed
  - Accept: with `block`, clicking the layer over an item that is an `<a>` (and one inside an `<a>`) doesn't navigate; `block(false)` restores it; e2e passes.
  - Commit: `fix(overlay): a blocking layer prevents link navigation of anchor items (T68)`
- [x] **T69 — Unique descriptor ids with an LLM**
  - Depends: none
  - Files: `src/detect/detect.ts`, `src/detect/llm-refine.ts`, `tests/unit/detect/llm-refine.test.ts`
  - Accept: heuristic results with a repeated id come back once on the error, empty and merge paths; `bun run check` passes.
  - Commit: `fix(detect): LLM refinement dedupes descriptor ids on every path (T69)`
- [x] **T70 — Relative include rules rescue parts**
  - Depends: none
  - Files: `src/exclude/engine.ts`, `tests/unit/exclude/engine.test.ts`
  - Accept: an include `:scope > .x` rescues a part `.x` that a builtin excludes; `bun run check` passes.
  - Commit: `fix(exclude): relative CSS include rules rescue parts (T70)`
- [x] **T71 — Suggestion edge cases**
  - Depends: none
  - Files: `src/detect/permalink.ts`, `src/selector/generate.ts`, `src/detect/structure.ts`, tests under `tests/unit/{detect,selector}/`
  - Accept: `suggestPermalinks([], …)` scores are numbers; a positional selector inside an item holding an overlay host matches the intended element; `bun run check` passes.
  - Commit: `fix(selector): suggestions count positions as CSS does and never score NaN (T71)`
- [x] **T72 — Bad URLs throw `FeedgrabError` or match nothing**
  - Depends: none
  - Files: `src/profile/match.ts`, `src/profile/profile.ts`, `src/overlay/open-overlay.ts`, `src/types.ts`, tests under `tests/unit/profile/`
  - Accept: `matchProfile('nope', …)` is `undefined`; `createProfile` with a bad URL throws `INVALID_PROFILE`; `openOverlay` with a bad URL mounts nothing; `FeedDescriptor.include` is `SelectorRule[]`; `bun run check` passes.
  - Commit: `fix(profile): bad URLs throw FeedgrabError or match nothing (T72)`
- [x] **T73 — Version 0.13.1**
  - Depends: T65–T72
  - Files: `README.md`, `package.json`, `src/index.ts`, `tests/unit/smoke.test.ts`, `scripts/release-tags.txt`
  - Accept: full Definition of Done; tag `v0.13.1`.
  - Commit: `chore: version 0.13.1`

## Phase V — What hosts need (v0.14.0)

- [x] **T74 — A bare-host profile matches its `www.` host**
  - Depends: T73
  - Read: PLAN §2
  - Files: `src/profile/match.ts`, `tests/unit/profile/match.test.ts`, `tests/unit/content/page-item.test.ts`
  - Accept: a `dev.to` profile matches `https://www.dev.to/` below an exact `www.dev.to` profile and above `*.dev.to`; `describePageItem` on `www.` uses it; `bun run check` passes.
  - Commit: `feat(profile): a bare-host profile also matches its www host (T74)`
- [x] **T75 — `itemIdFor`**
  - Depends: T73
  - Files: `src/feed/item-id.ts`, `src/content/page-item.ts`, `src/index.ts`, `tests/unit/feed/item-id.test.ts`, `tests/unit/api.test.ts`
  - Accept: `itemIdFor(link, { descriptor, ignoreParams })` equals the `FeedItem.id` a feed with that descriptor gives the link; `describePageItem` ids unchanged; `bun run check` passes.
  - Commit: `feat(feed): itemIdFor, the id a feed gives a URL (T75)`
- [x] **T76 — Kinds, overlay attribute and provider labels**
  - Depends: T73
  - Files: `src/content/kind.ts`, `src/content/providers.ts`, `src/env/dom.ts`, `src/overlay/host.ts`, `src/index.ts`, `tests/unit/content/providers.test.ts`, `tests/unit/api.test.ts`
  - Accept: `CONTENT_KINDS`, `MEDIA_KINDS`, `OVERLAY_ATTR`, `FILE_PROVIDER`, `providerLabel` exported; `providerLabel('youtube')` is `YouTube`, a registered provider's `label` wins, unknown names come back as given; `bun run check` passes.
  - Commit: `feat(content): export content kinds, the overlay attribute and provider labels (T76)`
- [x] **T77 — `parseLlmRequest`**
  - Depends: T73
  - Files: `src/llm/contract.ts`, `src/llm/index.ts`, `tests/unit/llm/contract.test.ts`, `tests/unit/api.test.ts`
  - Accept: a valid request comes back typed; anything else throws `LLM_BAD_REQUEST`; `bun run check` passes.
  - Commit: `feat(llm): parseLlmRequest validates a request from another context (T77)`
- [x] **T78 — The `feedgrab-proxy-only` export condition**
  - Depends: T73
  - Read: PLAN §2
  - Files: `scripts/build.ts`, `package.json`, `scripts/node-smoke.mjs`, `tests/unit/build.test.ts` as needed
  - Accept: `bun run build` writes `dist/proxy/*` with no `run-model` chunk importing `ai`; each export maps the condition; node-smoke imports the proxy tree; full Definition of Done.
  - Commit: `feat(build): feedgrab-proxy-only export condition without the model runner (T78)`
- [x] **T79 — Docs and version 0.14.0**
  - Depends: T74–T78
  - Files: `README.md`, `spec/PLAN-04.md`, `package.json`, `src/index.ts`, `tests/unit/smoke.test.ts`, `scripts/release-tags.txt`
  - Accept: README API rows; full Definition of Done; tag `v0.14.0`.
  - Commit: `chore: version 0.14.0`

## Phase W — Hygiene, docs and README (v0.14.1)

- [x] **T80 — One helper per job, no dead code**
  - Depends: T79
  - Read: PLAN §3
  - Files: `src/env/num.ts`, `src/env/text.ts`, `src/selector/candidates.ts`, `src/detect/*`, `src/content/*`, `src/feed/item-id.ts`, `src/env/dom.ts`, `src/browser.ts`, `src/server.ts`, `src/server/parse.ts`, `src/exclude/llm-classifier.ts`, tests as needed
  - Accept: one `round4`, `cleanText`, candidate helper set and heading list; no `isHiddenRendered`/`itemId`; entry files only re-export; classifier `dispose` clears its retry timer and failures aren't cached; `bun run check`, `build` and `check-size` pass.
  - Commit: `refactor: one helper per job, no dead code (T80)`
- [x] **T81 — Tests for untested modules**
  - Depends: T79
  - Files: `tests/unit/content/article.test.ts`, `tests/unit/llm/run-model-stub.test.ts`, `tests/unit/profile/migrate.test.ts`, `tests/unit/fixtures.test.ts`, `tests/unit/api.test.ts`
  - Accept: the new tests pass; every top-level fixture has its expected file; `/llm` and `/overlay` export lists are exact.
  - Commit: `test: article, run-model stub, migrations, fixture pairs, exact entry exports (T81)`
- [x] **T82 — CI and AGENTS**
  - Depends: T79
  - Files: `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `package.json`, `AGENTS.md`, `CLAUDE.md`, `spec/PLAN-03.md`
  - Accept: CI runs `check-size`; Node 24 and a pinned Bun in the workflows; `engines`; the source map lists every module and entry; PLAN-03 release rows complete.
  - Commit: `ci: check the bundle size; docs: source map and spec 04 (T82)`
- [x] **T83 — A README that invites**
  - Depends: T82
  - Files: `README.md`, `docs/API.md`, `docs/LLM.md`, `docs/DEVELOPMENT.md`, `docs/images/overlay.png`, `scripts/screenshot.ts`
  - Accept: a short README (pitch, badges, overlay picture, an example per mode, install, links); the full API and LLM setup in `docs/`; signed, annotated, main-only release steps.
  - Commit: `docs: a short README with the API, LLM and development guides in docs/ (T83)`
- [ ] **T84 — Version 0.14.1**
  - Depends: T80–T83
  - Files: `README.md`, `package.json`, `src/index.ts`, `tests/unit/smoke.test.ts`, `scripts/release-tags.txt`
  - Accept: full Definition of Done; tag `v0.14.1`.
  - Commit: `chore: version 0.14.1`
