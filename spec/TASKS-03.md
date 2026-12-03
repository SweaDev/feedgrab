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
- [ ] **T60 — Docs and version 0.11.0**
  - Depends: T59
  - Files: `README.md`, `package.json`, `src/index.ts`, `tests/unit/smoke.test.ts`
  - Accept: full Definition of Done; tag `v0.11.0`.
  - Commit: `chore: version 0.11.0`
