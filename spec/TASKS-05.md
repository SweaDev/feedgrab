# feedgrab 05: tasks

Spec: `spec/SPEC-05.md`. Plan: `spec/PLAN-05.md` (cited by section). Notes: `spec/NOTES-05.md`. Each phase ends in a tag; see `AGENTS.md` Git and releases.

## Phase X — Layers that hide, feeds with names (v0.15.0)

- [x] **T86 — Feeds have an optional name**
  - Depends: none
  - Read: PLAN §1
  - Files: `src/types.ts`, `src/profile/schema.ts`, `tests/unit/profile/name.test.ts`
  - Accept: a named descriptor keeps its name through `createProfile`, `serializeProfile` and `parseProfile`; an empty name is refused; `bun run check` passes.
  - Commit: `feat(profile): a feed descriptor can have a name (T86)`
- [x] **T87 — A layer can make its item opaque**
  - Depends: none
  - Read: PLAN §2, §3
  - Files: `src/overlay/backing.ts`, `src/overlay/item-overlay.ts`, `tests/unit/overlay/item-overlay.test.ts`, `tests/e2e/item-overlay-veil.spec.ts`
  - Accept: with every backdrop-root trigger, a `backdrop-filter` layer with `back(true)` leaves no sharp text, also in `display: contents` and absolutely positioned layouts, and nothing moves; `remove()` restores the inline style; Chromium and Firefox e2e pass.
  - Commit: `feat(overlay): a layer can make its item opaque, so a backdrop filter hides all of it (T87)`
- [x] **T88 — A layer can filter only the item's media**
  - Depends: T87
  - Read: PLAN §3
  - Files: `src/overlay/media-filter.ts`, `src/overlay/item-overlay.ts`, `tests/unit/overlay/item-overlay.test.ts`, `tests/e2e/item-overlay-veil.spec.ts`
  - Accept: images are filtered (also ones added later, and in a shadow root), text and the layer aren't; the shared style goes with the last filtered item; Chromium and Firefox e2e pass.
  - Commit: `feat(overlay): a layer can filter only its item's media (T88)`
- [x] **T89 — Docs and version 0.15.0**
  - Depends: T86–T88
  - Files: `docs/API.md`, `AGENTS.md`, `CLAUDE.md`, `README.md`, `package.json`, `src/index.ts`, `tests/unit/smoke.test.ts`, `scripts/release-tags.txt`
  - Accept: full Definition of Done; tag `v0.15.0`.
  - Commit: `chore: version 0.15.0`
