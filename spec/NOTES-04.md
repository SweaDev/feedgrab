# feedgrab 04: implementation notes

Places where the code intentionally differs from `PLAN-04.md`, and judgment calls. Format: `- T<nn>|<topic>: <decision> — <reason>`.

- T65|scope: 04 comes from an audit of feedgrab and Ghostify at the user's request; the work goes to the session branch and the tags stay local in `scripts/release-tags.txt`. Ghostify's v8 adopts §2 once v0.14.x is released.
- T76|kinds: `MEDIA_KINDS` is `['video', 'audio', 'pdf']` (`MediaInfo.kind`), not with `image` as PLAN §2 wrote: it names what a viewer plays, which is what Ghostify's copies held.
- T81|article: `extractArticle` is already covered in `tests/unit/content/page.test.ts` (copy-only, byline, null page), so no separate `article.test.ts`; `migrate(raw, to)` takes a target version so the step loop is tested while v1 has no migrations — the target only lowers what a caller accepts.
- T82|layers: `HEADING` moved to `selector/attrs.ts` — importing it from `content/fields` into `detect/permalink` (T80) made a runtime cycle fields → media → permalink → fields. The AGENTS source map now places `content/*` by its real imports (`describe.ts` uses `feed/check`, so L4).
