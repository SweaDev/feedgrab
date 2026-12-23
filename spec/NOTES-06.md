# feedgrab 06: implementation notes

Places where the code intentionally differs from `PLAN-06.md`, and judgment calls. Format: `- T<nn>|<topic>: <decision> — <reason>`.

- T90|scope: 06 comes from an audit of both repos and from Ghostify's longer post ids (Ghostify v10); the work goes to the session branch and the tags stay local in `scripts/release-tags.txt`.
- T96|hash: the second part is cyrb (two 32-bit multiplicative hashes), not SHA — ids are made synchronously in content scripts, where `crypto.subtle` is async, and they need no secrecy: a page can only collide with its own items, since hosts keep items per site.
- T96|identity: `itemIdentity` takes an options object instead of six positional parameters; it is internal.
- T97|default: long ids are the default although stored short ids no longer match them — a new host should get the safe ids without knowing about it, and one option keeps the old ones.
