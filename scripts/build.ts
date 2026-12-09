import { readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { BunPlugin } from 'bun';
import pkg from '../package.json';

const root = join(import.meta.dir, '..');
const dist = join(root, 'dist');

rmSync(dist, { recursive: true, force: true });

const external = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
].flatMap((name) => [name, `${name}/*`]);

/** Entries built again into `dist/proxy/` (all but the server and the provider packages). */
const PROXY_ENTRIES = [
  'src/index.ts',
  'src/overlay/index.ts',
  'src/llm/index.ts',
  'src/page.ts',
  'src/article.ts',
];

/** Files reachable from `entries` (relative to `dir`) that import `ai`. */
function aiImportsFrom(dir: string, entries: string[]): string[] {
  const seen = new Set<string>();
  const hits: string[] = [];
  const queue = [...entries];
  while (queue.length) {
    const rel = queue.shift() as string;
    if (seen.has(rel)) continue;
    seen.add(rel);
    const code = readFileSync(join(dir, rel), 'utf8');
    if (/from\s*["']ai["']|import\(\s*["']ai["']\s*\)/.test(code)) hits.push(rel);
    for (const m of code.matchAll(/(?:from\s*|import\(\s*|import\s*)["'](\.{1,2}\/[^"']+)["']/g)) {
      queue.push(join(dirname(rel), m[1] as string));
    }
  }
  return hits;
}

const esm = await Bun.build({
  entrypoints: [...PROXY_ENTRIES, 'src/server.ts', 'src/llm/providers.ts'].map((p) =>
    join(root, p),
  ),
  outdir: dist,
  root: join(root, 'src'),
  format: 'esm',
  target: 'browser',
  splitting: true,
  sourcemap: 'linked',
  external,
});
if (!esm.success) {
  for (const log of esm.logs) console.error(log);
  process.exit(1);
}

const stubRunModel: BunPlugin = {
  name: 'stub-run-model',
  setup(build) {
    build.onResolve({ filter: /run-model$/ }, () => ({
      path: join(root, 'src/llm/run-model.stub.ts'),
    }));
  },
};

const iife = await Bun.build({
  entrypoints: [join(root, 'src/browser.ts')],
  outdir: dist,
  naming: 'browser.global.js',
  format: 'iife',
  minify: true,
  target: 'browser',
  plugins: [stubRunModel],
});
if (!iife.success) {
  for (const log of iife.logs) console.error(log);
  process.exit(1);
}

// The same entries without the AI SDK model runner (`feedgrab-proxy-only` export condition), for
// bundles that pass only proxy backends. One tree, so hosts get one FeedgrabError class.
const proxyDir = join(dist, 'proxy');
const proxy = await Bun.build({
  entrypoints: PROXY_ENTRIES.map((p) => join(root, p)),
  outdir: proxyDir,
  root: join(root, 'src'),
  format: 'esm',
  target: 'browser',
  splitting: true,
  sourcemap: 'linked',
  external,
  plugins: [stubRunModel],
});
if (!proxy.success) {
  for (const log of proxy.logs) console.error(log);
  process.exit(1);
}
const leaks = aiImportsFrom(
  proxyDir,
  PROXY_ENTRIES.filter((p) => !p.startsWith('src/llm/')).map((p) =>
    p.replace(/^src\//, '').replace(/\.ts$/, '.js'),
  ),
);
if (leaks.length) {
  console.error(`dist/proxy: the core reaches the AI SDK through ${leaks.join(', ')}`);
  process.exit(1);
}

const tsc = Bun.spawnSync(['bunx', 'tsc', '-p', 'tsconfig.build.json'], {
  cwd: root,
  stdout: 'inherit',
  stderr: 'inherit',
});
if (tsc.exitCode !== 0) process.exit(tsc.exitCode ?? 1);

for (const out of [...esm.outputs, ...iife.outputs]) {
  if (out.kind === 'sourcemap') continue;
  const rel = out.path.slice(root.length + 1);
  console.log(`${rel.padEnd(36)} ${(statSync(out.path).size / 1024).toFixed(1)} KB`);
}
