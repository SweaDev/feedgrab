# feedgrab 03: plan

Spec: `spec/SPEC-03.md`. Tasks: `spec/TASKS-03.md`. Notes: `spec/NOTES-03.md`. v1 and 02 rules (`AGENTS.md` hard rules) all still apply.

## 1. Types (`src/types.ts`)
```ts
type PageItemOptions = { profiles?: readonly SiteProfile[]; ignoreParams?: readonly string[] };
type PageItem = {
  role: 'feed' | 'item' | 'page';
  id: string;        // ids[0]
  ids: string[];     // every id the host's feeds may give it
  url: string;       // canonical
  feed?: { descriptorId: string; type: FeedContentType; items: number };
  content: PageDescription;
};
```

## 2. `describePageItem` (`src/content/page-item.ts`, L4: it uses `checkDescriptor`)
- `content = describePage(doc, url)`.
- Profiles of other hosts are dropped (`hostSpecificity`).
- **ids:** for each descriptor of the host's profiles in order, then the default rules: keep `permalinkParams`, else drop `permalinkIgnore` plus `ignoreParams`; apply them to the given URL, then to the canonical one; `permalinkId` of each, first occurrence wins. With none (an unparsable URL), `permalinkId(content.url)`.
- **feed:** `matchProfile(url, profiles)`, then the first of its feeds whose `checkDescriptor` finds at least 2 items.
- **item:** not a feed, the host has profiles, and the page describes one item: JSON-LD (confidence 0.95), media, or an `og:type` other than `website`.
- **page:** anything else.

## 3. Entry and releases
`feedgrab/page` exports `describePageItem` and the types; the core and the IIFE are unchanged.

| Tag | Contents |
|---|---|
| v0.10.0 | §1, §2, README, tests |
| v0.11.0 | §4, README, tests |
| v0.12.0 | `overlayItem` covers its item with CSS (T61, NOTES-03), README, tests |
| v0.13.0 | `overlayItem`'s `block` (T63, NOTES-03), README, tests |

## 4. Stale heads (`src/content/page.ts`)
A single-page app that moves to another page changes the URL, `document.title` and the body, but often leaves the head (canonical link, Open Graph, Twitter, JSON-LD) describing the first page.
- **Stale** when both hold: the head URL (canonical, else `og:url`) is another page than the given URL (another host ignoring `www.`/`m.`, another path ignoring a trailing slash, or a head query param missing or different in the given URL); and the head title (JSON-LD headline/name, else `og:title`, else `twitter:title`) and `doc.title` don't contain one another. No head URL or no title means not stale.
- **Then** `describePage` reads only the body, `doc.title` and the given URL: no meta, JSON-LD, canonical or oEmbed; `url` is the given URL; media from the body and the URL's provider; `images: []`, `confidence: 0.5`, `stale: true`. `describePageItem` ignores `og:type` for the role.
- `PageDescription.stale?: true` tells a host that can fetch the URL to describe the fetched document instead.

## Public API
02 exports plus `feedgrab/page`: `describePageItem`. Types: `PageItem`, `PageItemOptions`. `PageDescription.stale` (v0.11.0). `overlayItem`'s `block` option and `ItemOverlay.block()` (v0.13.0).

## Decisions
03 logged its decisions in `spec/NOTES-03.md`.
