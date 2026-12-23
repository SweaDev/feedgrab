# Developing feedgrab

Conventions for contributors and coding agents are in [AGENTS.md](../AGENTS.md); specs, plans and
decision notes are in [`spec/`](../spec/).

## Setup

```sh
scripts/setup-env.sh   # tools, Bun, the sibling Ghostify checkout, git identity and signing key
bun install
```

Needs Bun ≥ 1.3 and Node ≥ 22 (CI uses Node 24, and runs the built package on 22 too). `bun run test:e2e` also needs the Playwright
browsers: `bunx playwright install --with-deps chromium firefox`.

## Scripts

| Script | Purpose |
|---|---|
| `bun run check` | Biome lint + `tsc` typecheck + unit tests (happy-dom) |
| `bun run build` | ESM entries, the proxy-only tree (`dist/proxy`), the IIFE bundle and `.d.ts` files |
| `bun run scripts/check-size.ts` | The IIFE must be ≤ 125 KB and free of noncharacters and lone surrogates |
| `bun run smoke:node` | Build, then import the built package under Node |
| `bun run test:e2e` | Playwright: Bun/browser parity, live scroll, overlay, theme (Chromium + Firefox) and the extension smoke test (Chromium) |
| `bun run test:live` | Opt-in tests against a real model (skipped unless `FD_LLM_MODEL` is set) |
| `bun run --filter feedgrab-example-extension build` / `build:firefox` | The example extension (build the root first) |
| `bun run check:all` | Everything CI runs |
| `bun scripts/screenshot.ts` | Re-render `docs/images/overlay.png` after `bun run build` (`CHROMIUM_PATH` picks another Chromium) |

## Releasing

Releases are GitHub releases with a packed tarball; feedgrab is not on npm. They are built only
from `main`.

1. Get `bun run check:all` green.
2. Bump `version` in `package.json`, `VERSION` in `src/index.ts`, the expected version in
   `tests/unit/smoke.test.ts` and the tarball URL in the README's Install section.
3. Commit, then create a **signed, annotated** tag on `main` that matches the version:

   ```sh
   git tag -a v0.15.1 -m "What it adds"
   git push origin main v0.15.1
   ```

The release workflow (`.github/workflows/release.yml`) refuses a tag whose commit is not on
`main` or that doesn't match `package.json`, runs the full CI, packs the build with `npm pack` and
attaches the tarball to a new GitHub release. Only the newest tag without a release is built, so
moving old tags (for example after `scripts/resign-history.sh`) doesn't rebuild old releases.
