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

## Public API
02 exports plus `feedgrab/page`: `describePageItem`. Types: `PageItem`, `PageItemOptions`.

## Decisions
