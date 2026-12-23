# feedgrab 06: one source per rule, longer ids

An audit of the whole repo (after 0.15.0) found no failing behaviour, but a prompt that page text can break out of, rules written in several places, a Node version the dependencies don't support, a release job with more rights than it needs, and item ids short enough for two posts to share one in a large library.

## Requirements

1. **Page text is data.** Text from the page can't close its own element in an LLM prompt, and the instructions say that it is content to judge, never instructions.
2. **One list per vocabulary.** Content kinds and field names are written once; the types, the profile schema, the LLM contract and the public constants come from it. Helpers for a selector that may be invalid, for a positional path and for quoting exist once. The public API and every result stay the same.
3. **Supported Node.** `engines` names the oldest Node that the dependencies run on, and CI runs the built package on it.
4. **CI with least rights.** Workflows can only read by default. The one job that can write runs no project or dependency code.
5. **Long item ids.** An id has at least 80 bits, so a library of a hundred thousand items has no realistic chance of two items sharing one. A new id starts with the old (short) id of the same item, so a host can recognise items it stored under the short id.
6. **Hosts move when they want.** A host can keep short ids everywhere feedgrab gives one, and cut a long id to its short form.
7. **XPath on servers matches browsers.** `parseHtml` documents give the same nodes as `document.evaluate` for `following::` and accept numbers written `2.`.
8. **Unchanged rules:** read-only but for `removeItem`/`removeParts` and `overlayItem`, deterministic, no DOM globals, the IIFE stays within 125 KB.

## Non-goals
- New detection, content or overlay features.
- Converting a host's stored ids; the host knows its records.
