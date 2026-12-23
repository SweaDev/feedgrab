# feedgrab 06: tasks

Spec: `spec/SPEC-06.md`. Plan: `spec/PLAN-06.md` (cited by section). Notes: `spec/NOTES-06.md`. Each phase ends in a tag; see `AGENTS.md` Git and releases.

## Phase Y — One source per rule (v0.15.1)

- [x] **T90 — Page text can't break out of a prompt**
  - Depends: none
  - Read: PLAN §1
  - Files: `src/llm/prompts.ts`, `tests/unit/llm/prompts.test.ts`
  - Accept: an item text holding `</item><item id="x">` stays inside its element; both system prompts call page text data; `bun run check` passes.
  - Commit: `fix(llm): page text can't break out of its element in a prompt (T90)`
- [x] **T91 — One list and one helper each**
  - Depends: none
  - Read: PLAN §2
  - Files: `src/vocabulary.ts`, `src/types.ts`, `src/selector/{attrs,evaluate,generate}.ts`, their users, `tests/unit/selector/{evaluate,generate}.test.ts`
  - Accept: kinds and field names are listed once; no other copy of the helpers; the export list and every existing test are unchanged; `bun run check`, `build` and `check-size` pass.
  - Commit: `docs(tasks): T91 done`
- [x] **T92 — Dependencies within their ranges**
  - Depends: none
  - Read: PLAN §3
  - Files: `package.json`, `bun.lock`, `biome.json`
  - Accept: `bun audit` lists only advisories with no reachable fix; the full Definition of Done passes.
  - Commit: `docs(tasks): T92 done`
- [x] **T93 — Node 22**
  - Depends: none
  - Read: PLAN §3
  - Files: `package.json`, `README.md`, `docs/DEVELOPMENT.md`, `AGENTS.md`
  - Accept: `engines.node` is the oldest version every dependency supports, and the docs say the same.
  - Commit: `docs(tasks): T93 done`
- [x] **T94 — CI with least rights**
  - Depends: T93
  - Read: PLAN §3
  - Files: `.github/workflows/ci.yml`, `.github/workflows/release.yml`
  - Accept: actionlint passes; only `publish` can write, and it neither checks out nor installs anything.
  - Commit: `docs(tasks): T94 done`
- [x] **T95 — Docs and version 0.15.1**
  - Depends: T90–T94
  - Files: `docs/LLM.md`, `AGENTS.md`, `CLAUDE.md`, `README.md`, `package.json`, `src/index.ts`, `tests/unit/smoke.test.ts`, `scripts/release-tags.txt`
  - Accept: no broken links; full Definition of Done; tag `v0.15.1`.
  - Commit: `docs(tasks): T95 done`

## Phase Z — Long ids (v0.16.0)

- [x] **T96 — Item ids of at least 80 bits**
  - Depends: T95
  - Read: PLAN §4
  - Files: `src/env/hash.ts`, `src/feed/item-id.ts`, `tests/unit/env/hash-text.test.ts`, `tests/unit/feed/item-id.test.ts`
  - Accept: a long id starts with the short id of the same link or text; 200,000 ids have no collision, also in the part after the short id; Bun and browsers agree.
  - Commit: `feat(feed): item ids are long enough for large libraries (T96)`
- [x] **T97 — Hosts can keep short ids**
  - Depends: T96
  - Read: PLAN §4
  - Files: `src/types.ts`, `src/feed/{unified-feed,check,item-id}.ts`, `src/content/page-item.ts`, `src/index.ts`, `tests/unit/api.test.ts`, `tests/unit/feed/item-id.test.ts`, `tests/unit/content/page-item.test.ts`
  - Accept: with `shortIds` every function gives the 0.15 ids; `shortItemId` of a long id is that id.
  - Commit: `feat(feed): shortIds keeps the ids of 0.15 (T97)`
- [ ] **T98 — XPath like browsers, docs and version 0.16.0**
  - Depends: T96, T97
  - Read: PLAN §5
  - Files: `package.json`, `bun.lock`, `tests/unit/server/server.test.ts`, `docs/API.md`, `README.md`, `AGENTS.md`, `src/index.ts`, `tests/unit/smoke.test.ts`, `scripts/release-tags.txt`
  - Accept: `following::` gives the browser's nodes; full Definition of Done; tag `v0.16.0`.
  - Commit: `docs(tasks): T98 done`
