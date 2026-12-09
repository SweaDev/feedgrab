# feedgrab 04: sound edges and what hosts need

03 (`SPEC-03.md`) describes the page a host has open. 04 is an audit release: it fixes the bugs an audit of feedgrab and Ghostify found, moves into feedgrab the feed rules Ghostify had to copy, and tidies the code, docs and README so the library is easy to adopt.

## Requirements

1. **Correctness.** `ingest` keeps `openFeed`'s `baseUrl`; a re-attached item reports the status it had; live feeds don't keep detached nodes or unbounded stats; `hasLayout` never stays `false` for a page that later lays out; a blocking `overlayItem` follows no link even when the item is a link; `detectFeeds` never returns two descriptors with one id; a relative CSS `include` rescues parts; selector suggestions never score `NaN` and count positions as CSS does; public APIs given a bad URL throw `FeedgrabError` and leave nothing behind.
2. **One rule, owned here.** What a host would otherwise copy is public:
   - a profile for a bare host (`dev.to`) also matches its `www.` host;
   - `itemIdFor`: the id a feed gives a URL under a descriptor's permalink rules and the host's ignored params;
   - `CONTENT_KINDS`, `MEDIA_KINDS`, `OVERLAY_ATTR`, `FILE_PROVIDER` and `providerLabel` (a provider's display name);
   - `parseLlmRequest`: validates an LLM request that crossed a process boundary;
   - a `feedgrab-proxy-only` export condition: the same entries without the AI SDK model runner, for bundles that only pass proxy backends.
3. **Clean code and docs.** One helper per job (rounding, text cleaning, kind and field lists), no dead code, entry files only re-export, the source map in `AGENTS.md` lists every module, and CI checks the bundle size.
4. **A README that invites.** A short, professional README with a picture of the overlay, an example per mode and links to the full API, LLM and development docs in `docs/`.
5. **Unchanged rules:** read-only (but `removeItem`/`removeParts` and `overlayItem`), deterministic, never fetches, no DOM globals, public APIs throw only `FeedgrabError`, the IIFE stays within 125 KB.

## Non-goals
- New detection heuristics or new content kinds.
- Host UI, storage or fetching.
