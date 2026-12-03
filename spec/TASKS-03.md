# feedgrab 03: tasks

Spec: `spec/SPEC-03.md`. Plan: `spec/PLAN-03.md` (cited by section). Notes: `spec/NOTES-03.md`. Each phase ends in a tag; see `AGENTS.md` Git and releases.

## Phase Q — The open page (v0.10.0)

- [x] **T57 — `describePageItem`: the open page's role, ids and content**
  - Depends: none
  - Read: PLAN §1, §2; NOTES-02 T52
  - Files: `src/types.ts`, `src/content/page-item.ts`, `src/page.ts`, `tests/unit/content/page-item.test.ts`, `tests/unit/api.test.ts`, `README.md`
  - Accept: a feed page of the host is `feed` with its descriptor; an item page's `id` equals the `FeedItem.id` the host's feed gives its link; ids follow `permalinkParams`, the canonical URL and `ignoreParams`; pages of other hosts or without profiles are `page`; read-only and deterministic; `bun run check` passes.
  - Commit: `feat(page): describePageItem, the open page as a feed, an item or a page (T57)`
- [ ] **T58 — Docs and version 0.10.0**
  - Depends: T57
  - Files: `AGENTS.md`, `README.md`, `package.json`, `src/index.ts`, `tests/unit/smoke.test.ts`
  - Accept: full Definition of Done; tag `v0.10.0`.
  - Commit: `chore: version 0.10.0`
