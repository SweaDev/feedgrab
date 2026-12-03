# feedgrab 03: implementation notes

Places where the code intentionally differs from `PLAN-03.md`, and judgment calls. Format: `- T<nn>|<topic>: <decision> — <reason>`.

- T57|entry: `describePageItem` lives in `feedgrab/page` beside `describePage`, not in the core: the IIFE has 0.4 KB left (NOTES-02 T55), and only hosts that keep open pages need it. It pulls `checkDescriptor` (and so `openFeed`) into that entry, which is fine outside the IIFE.
- T57|role: `item` needs profiles for the host. Without them every page is a `page`: feedgrab can't tell an article of a site nobody set up from any other page, and hosts only need the distinction where their feeds might show the page.
- T57|ids: the given URL comes before the canonical one, because a feed's links are what the user followed to reach the page; the canonical URL still adds an id when a site's links and canonical URLs differ.
- T57|fixtures: the tests reuse `blog-list` (feed page) and `pages/page-article` (item page) instead of new fixtures; a feed page and an item page of the same host is exactly what they already are.
- T59|stale: a head counts as stale only when both its URL and its title disagree with the page's, so a page whose canonical URL is elsewhere (syndicated posts, AMP) keeps its head. When stale, the head is dropped whole rather than field by field: an `og:image` or description can't be told apart from the old page's. Images are empty because body images may be ads or avatars; hosts that can fetch the URL get the real ones from the fetched head.
