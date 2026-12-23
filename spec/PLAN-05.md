# feedgrab 05: plan

Spec: `spec/SPEC-05.md`. Tasks: `spec/TASKS-05.md`. Notes: `spec/NOTES-05.md`. Every earlier rule (`AGENTS.md` hard rules) still applies.

## 1. Feed names (v0.15.0)
- `types.ts`: `FeedDescriptor.name?: string`. `profile/schema.ts`: optional, non-empty. No version bump: an optional field needs no migration.

## 2. Why text shows through a layer
`backdrop-filter` paints a filtered copy of the backdrop over the original, so the original is hidden only where the copy is opaque. The copy starts at the nearest backdrop root (an ancestor with `opacity`, `filter`, `mask`, `clip-path`, `mix-blend-mode`, `backdrop-filter`, `view-transition-name`, or `will-change` for one of them). When the page's background is above that root, only the item's own opaque parts (a thumbnail) are hidden, and text shows through with a faint blurred halo. `isolation: isolate` on the item does the same when something in the item uses `mix-blend-mode`.

Rejected: `filter` on the item's children. It misses `display: contents` wrappers and text nodes, and makes each child a containing block, which moves absolutely positioned content.

## 3. `ItemOverlay.back` and `ItemOverlay.filterMedia` (v0.15.0)
```ts
type ItemOverlay = { /* 04 */ back(on: boolean): void; filterMedia(css: string | null): void };
```
- `overlay/backing.ts`, `backdropColor(el, own)`: the item's own `background-color` and its ancestors' (through slots and shadow hosts, skipping `display: contents`), composited up to the first opaque one, else `Canvas`. An item that is opaque itself needs no backing.
- `overlay/media-filter.ts`: one shared `<style data-feedgrab-overlay>` per root (document or shadow root) that holds a filtered item, removed with the last one. The item carries `data-feedgrab-media` and `--fd-media-filter`.
- `overlay/item-overlay.ts`: both go through the item's saved inline styles, are counted per layer, are put back by `sync()` and undone by `remove()`.

## Releases
| Tag | Contents |
|---|---|
| v0.15.0 | §1, §3, docs, tests |

## Public API
04 exports; `ItemOverlay.back`, `ItemOverlay.filterMedia`, `FeedDescriptor.name`.

## Decisions
