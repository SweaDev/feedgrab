# feedgrab 03: tasks

Spec: `spec/SPEC-03.md`. Plan: `spec/PLAN-03.md` (cited by section). Notes: `spec/NOTES-03.md`. Each phase ends in a tag; see `AGENTS.md` Git and releases.

## Phase Q — The open page (v0.10.0)

- [x] **T57 — `describePageItem`: the open page's role, ids and content**
  - Depends: none
  - Read: PLAN §1, §2; NOTES-02 T52
  - Files: `src/types.ts`, `src/content/page-item.ts`, `src/page.ts`, `tests/unit/content/page-item.test.ts`, `tests/unit/api.test.ts`, `README.md`
  - Accept: a feed page of the host is `feed` with its descriptor; an item page's `id` equals the `FeedItem.id` the host's feed gives its link; ids follow `permalinkParams`, the canonical URL and `ignoreParams`; pages of other hosts or without profiles are `page`; read-only and deterministic; `bun run check` passes.
  - Commit: `feat(page): describePageItem, the open page as a feed, an item or a page (T57)`
- [x] **T58 — Docs and version 0.10.0**
  - Depends: T57
  - Files: `AGENTS.md`, `README.md`, `package.json`, `src/index.ts`, `tests/unit/smoke.test.ts`
  - Accept: full Definition of Done; tag `v0.10.0`.
  - Commit: `chore: version 0.10.0`

## Phase R — Stale heads (v0.11.0)

- [x] **T59 — `describePage` ignores a stale head**
  - Depends: T57
  - Read: PLAN §4
  - Files: `src/types.ts`, `src/content/page.ts`, `src/content/page-item.ts`, `tests/unit/content/page.test.ts`, `tests/unit/content/page-item.test.ts`
  - Accept: a head whose URL and title both disagree with the given URL and `doc.title` is ignored and `stale` is set; a YouTube watch page keeps the given URL's video; a different canonical URL alone, tracking params, or a missing canonical URL is not stale; a stale page's `og:type` doesn't make it an item; `bun run check` passes.
  - Commit: `fix(page): describePage ignores a head left over from another page (T59)`
- [x] **T60 — Docs and version 0.11.0**
  - Depends: T59
  - Files: `README.md`, `package.json`, `src/index.ts`, `tests/unit/smoke.test.ts`
  - Accept: full Definition of Done; tag `v0.11.0`.
  - Commit: `chore: version 0.11.0`

## Phase S — A layer that holds its place (v0.12.0)

- [x] **T61 — `overlayItem` covers its item with CSS**
  - Depends: T55
  - Read: NOTES-02 T55
  - Files: `src/overlay/item-overlay.ts`, `tests/unit/overlay/item-overlay.test.ts`, `tests/e2e/item-overlay.spec.ts`, `spec/NOTES-03.md`, `README.md`
  - Accept: the layer equals the item's border box for block, flex (centred) and grid items, after the site appends children or the content grows, and at every scroll step without waiting a frame; it paints above an item child with `z-index: 5` and under a sticky header with `z-index: 10`; the item's inline `position`/`isolation` come back on the last `remove()`; `bun run check` and the e2e pass; the IIFE stays within 120 KB.
  - Commit: `fix(overlay): overlayItem covers its item with CSS instead of measuring it (T61)`
- [x] **T62 — Docs and version 0.12.0**
  - Depends: T61
  - Files: `README.md`, `package.json`, `src/index.ts`, `tests/unit/smoke.test.ts`
  - Accept: full Definition of Done; tag `v0.12.0`.
  - Commit: `chore: version 0.12.0`

## Phase T — A layer that can block the pointer (v0.13.0)

- [x] **T63 — `overlayItem` can block the pointer**
  - Depends: T61
  - Read: NOTES-03 T61
  - Files: `src/overlay/item-overlay.ts`, `scripts/check-size.ts`, `tests/unit/overlay/item-overlay.test.ts`, `tests/e2e/item-overlay.spec.ts`, `spec/NOTES-03.md`, `spec/PLAN-03.md`, `spec/SPEC-03.md`, `README.md`, `AGENTS.md`
  - Accept: with `block`, the layer takes the pointer (`elementFromPoint` over a link in the item is the layer), presses and clicks on it reach no listener on the item and follow no link, hover events still bubble, and controls in its shadow root still get clicks; `block(false)` lets everything through again; the IIFE stays within 125 KB; `bun run check` and the e2e pass.
  - Commit: `feat(overlay): overlayItem can block the pointer (T63)`
- [x] **T64 — Docs and version 0.13.0**
  - Depends: T63
  - Files: `README.md`, `package.json`, `src/index.ts`, `tests/unit/smoke.test.ts`
  - Accept: full Definition of Done; tag `v0.13.0`.
  - Commit: `chore: version 0.13.0`
