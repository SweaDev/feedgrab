# feedgrab 05: layers that hide, feeds with names

04 (`SPEC-04.md`) made `overlayItem` cover an item in any layout. A host that veils items with a `backdrop-filter` in that layer still gets a different result per site: on some feeds the item's text shows through, sharp. 05 lets a layer hide everything, or only the media, in any page, and gives a feed a name a host can show.

## Requirements

1. **A layer can hide everything.** With `back(true)`, the item is opaque while the layer is on it, in the colour already seen behind it, so a `backdrop-filter` in the layer hides all of the item: text without a background of its own, content in `display: contents` wrappers and bare text nodes included, whatever the page's ancestors do (`opacity`, `filter`, `mask`, `clip-path`, `mix-blend-mode`, `will-change`, `view-transition-name`). Nothing in the item moves.
2. **A layer can filter only the media.** With `filterMedia(css)`, the item's images, videos and embeds get a CSS filter, also those that load later; its text stays as it is.
3. **One layer per item.** Neither adds an element to the item, and both work in Chromium and Firefox. `remove()` puts the item back exactly as it was.
4. **A feed can have a name.** `FeedDescriptor.name` is an optional label for people. feedgrab keeps it in profiles and never derives anything from it.
5. **Unchanged rules:** read-only but for `removeItem`/`removeParts` and `overlayItem`, deterministic, no DOM globals, the IIFE stays within 125 KB.

## Non-goals
- What the layer looks like, which mode a host uses, and how a host names its feeds.
- Images a page's stylesheet sets as a background (`filterMedia` sees inline ones only).
