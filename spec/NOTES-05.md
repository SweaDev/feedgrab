# feedgrab 05: implementation notes

Places where the code intentionally differs from `PLAN-05.md`, and judgment calls. Format: `- T<nn>|<topic>: <decision> — <reason>`.

- T86|scope: 05 comes from Ghostify's veil modes and feed names (Ghostify v9); the work goes to the session branch and the tag stays local in `scripts/release-tags.txt`.
- T87|color: a see-through background is mixed in CSS (`color-mix` over `rgb(from … / 1)`), not computed — computed colours come in any colour space (`oklch` with Tailwind v4), and a canvas readback is altered by anti-fingerprinting browsers. Where relative colours are missing the value is ignored and the item stays as it was.
- T87|priority: the backing is `!important` — a page's own `!important` hover or theme rule would make the item see-through again.
- T87|firefox: Playwright's Firefox screenshots don't draw `backdrop-filter`, so the e2e tests check there that the item is opaque and unmoved, and check pixels in Chromium. A real Firefox 157 window (captured under Xvfb) blurs all of the item.
- T88|media: `picture` is not in the list (its `img` would be filtered twice), nor is an inline background image around other media.
