# feedgrab 06: plan

Spec: `spec/SPEC-06.md`. Tasks: `spec/TASKS-06.md`. Notes: `spec/NOTES-06.md`. Every earlier rule (`AGENTS.md` hard rules) still applies.

## 1. Prompts (v0.15.1)
- `llm/prompts.ts`: `&`, `<`, `>` and `"` in item texts and ids become entities. Both system prompts say that the page's text is data.

## 2. One source per rule (v0.15.1)
- `vocabulary.ts` (L0): `CONTENT_KINDS` and `FIELD_NAMES` as const tuples; `types.ts` derives `ContentKind` and `FieldName` from them. `profile/schema.ts`, `llm/contract.ts` (all fields but `html`), `content/kind.ts` and `content/describe.ts` use them.
- `selector/evaluate.ts`: `queryAll` and `queryFirst`, the forms of `evaluateSelector` for selectors that may be invalid (they find nothing). They replace the copies in `content/fields.ts`, `detect/{structure,permalink,llm-refine}.ts` and `exclude/{rules,engine}.ts`.
- `selector/attrs.ts`: `css(value)` and `quoted`. `selector/generate.ts`: `positionalPath(root, el)`, used by the permalink and structure candidates.

## 3. Tooling (v0.15.1)
- Dependencies within their ranges. `engines.node` `>=22` (`ai` 7 needs it).
- `ci.yml` and `release.yml`: `permissions: contents: read`. `ci.yml` runs the Node smoke test on 22 and 24. `release.yml` has a `pack` job (read) that builds and uploads the tarball, and a `publish` job (write) that downloads it and creates the release, without a checkout or an install. Third-party actions are pinned to a commit.

## 4. Long ids (v0.16.0)
- `env/hash.ts`: `longHash(str)` = `hashString(str)` (FNV-1a 32, 7 characters) followed by a second, differently mixed hash (cyrb, 2 × 32 bits, 14 characters).
- `feed/item-id.ts`: `permalinkId`, `itemIdFor` and `itemIdentity` give `i_` + `longHash`; with `shortIds`, `i_` + `hashString`. `shortItemId(id)` cuts any item id to its short form.
- `shortIds?: boolean` on `FeedOptions`, `checkDescriptor`, `itemIdFor`, `permalinkId` and `PageItemOptions`.
- Descriptor and rule ids (`fd_`, `r_`) stay short: they are unique among a handful.

## 5. XPath (v0.16.0)
- `xpath` 0.1 in `server/parse.ts`.

## Releases
| Tag | Contents |
|---|---|
| v0.15.1 | §1–§3 |
| v0.16.0 | §4, §5 |

## Public API
05 exports; `shortItemId`; `FeedOptions.shortIds`, `PageItemOptions.shortIds`, `shortIds` in the options of `checkDescriptor`, `itemIdFor` and `permalinkId`.

## Decisions
