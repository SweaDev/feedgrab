# feedgrab 03: the page a host has open

02 (`SPEC-02.md`) describes feeds, their items, and an item's own page that a host fetched. 03 lets a host keep **the page it has open** like a feed item: feedgrab says what that page is for the host's profiles, and which item id the host's feeds give it, so the host can store it once and find it again from a feed.

## Requirements

1. **Page role.** Given a `Document`, its URL and the host's profiles, feedgrab says whether the page is a **feed** (a feed of the matching profile shows items there), an **item** (a page of one item, such as an article, video or post, on a host the profiles cover) or a plain **page**.
2. **Item ids.** feedgrab gives the page the `FeedItem.id` a feed of the host would give a link to it, under each descriptor's permalink rules (`permalinkParams`, `permalinkIgnore`) and the host's ignored parameters, for the given and the canonical URL. The first is the page's id; the host matches stored items against all of them.
3. **Content.** The page's content is the same `ItemContent` a feed item has (from `describePage`), plus its canonical URL, site name and oEmbed endpoint, so hosts store pages and feed items in one shape.
4. **Unchanged 02 rules:** read-only, deterministic, never fetches, no DOM globals, public APIs throw only `FeedgrabError`, and the IIFE stays within 125 KB (raised from 120 KB in v0.13.0; `describePageItem` lives in `feedgrab/page`).

## Non-goals
- Fetching or serializing the page, storage, the host's lists and UI (host concerns).
- Learning a site's item-page URL pattern from its feeds (a later spec may).
