import { childPosition, elementChildren } from '../env/dom';
import { isStableClass, isStableToken, stableClasses } from '../signature/classes';
import type { Selector } from '../types';
import { css, quoted } from './attrs';
import { queryFirst } from './evaluate';

/** Attributes considered stable enough for selectors (never `data-fixture-*`). */
export const STABLE_ATTRS = [
  'role',
  'data-testid',
  'data-test',
  'aria-label',
  'itemtype',
  'itemprop',
];

/** `CSS.escape`, implemented locally (no global `CSS`). */
export function cssEscape(value: string): string {
  let out = '';
  const len = value.length;
  for (let i = 0; i < len; i++) {
    const ch = value.charAt(i);
    const code = value.charCodeAt(i);
    if (code === 0) out += '�';
    else if (
      (code >= 0x1 && code <= 0x1f) ||
      code === 0x7f ||
      (i === 0 && code >= 0x30 && code <= 0x39) ||
      (i === 1 && code >= 0x30 && code <= 0x39 && value.charCodeAt(0) === 0x2d)
    )
      out += `\\${code.toString(16)} `;
    else if (i === 0 && len === 1 && code === 0x2d) out += `\\${ch}`;
    else if (
      code >= 0x80 ||
      code === 0x2d ||
      code === 0x5f ||
      (code >= 0x30 && code <= 0x39) ||
      (code >= 0x41 && code <= 0x5a) ||
      (code >= 0x61 && code <= 0x7a)
    )
      out += ch;
    else out += `\\${ch}`;
  }
  return out;
}

/** Simple selectors for one element, most preferred first. */
function simpleCandidates(el: Element): string[] {
  const tag = el.tagName.toLowerCase();
  const out: string[] = [];
  const id = el.getAttribute('id');
  if (id && isStableToken(id)) out.push(`#${cssEscape(id)}`);
  const classes = stableClasses(el).map((c) => `.${cssEscape(c)}`);
  out.push(...classes);
  for (const name of STABLE_ATTRS) {
    const v = el.getAttribute(name);
    if (v && v.length <= 60) out.push(`[${name}=${quoted(v)}]`);
  }
  if (classes.length) out.push(tag + classes.join(''));
  out.push(tag);
  return out;
}

function uniqueIn(doc: Document, sel: string, el: Element): boolean {
  try {
    const found = doc.querySelectorAll(sel);
    return found.length === 1 && found[0] === el;
  } catch {
    return false;
  }
}

function nthChild(el: Element): string {
  return `${el.tagName.toLowerCase()}:nth-child(${childPosition(el)})`;
}

/** Best simple selector distinguishing `el` among its siblings. */
function levelSelector(el: Element): string {
  const parent = el.parentElement;
  if (!parent) return el.tagName.toLowerCase();
  const siblings = elementChildren(parent);
  for (const cand of simpleCandidates(el)) {
    try {
      if (siblings.filter((s) => s.matches(cand)).length === 1) return cand;
    } catch {}
  }
  return nthChild(el);
}

/** `tag:nth-child(n)` chain from `root` (inclusive) down to `el`. */
export function buildPathSelector(el: Element, root: Element): string {
  const parts: string[] = [];
  for (let cur: Element | null = el; cur && cur !== root; cur = cur.parentElement) {
    parts.unshift(nthChild(cur));
  }
  parts.unshift(root.tagName.toLowerCase());
  return parts.join(' > ');
}

/** Shortest unique selector built from stable ids, classes, attributes and tags. */
function findUnique(el: Element): string {
  const doc = el.ownerDocument;
  for (const cand of simpleCandidates(el)) if (uniqueIn(doc, cand, el)) return cand;
  const body = doc.body;
  let path = levelSelector(el);
  for (let cur = el.parentElement; cur; cur = cur.parentElement) {
    if (uniqueIn(doc, path, el)) return path;
    if (cur === body || cur === doc.documentElement) break;
    const unique = simpleCandidates(cur).find((c) => uniqueIn(doc, `${c} ${path}`, el));
    if (unique) return `${unique} ${path}`;
    path = `${levelSelector(cur)} > ${path}`;
  }
  const rooted = `body > ${path}`;
  if (uniqueIn(doc, rooted, el)) return rooted;
  throw new Error('no unique selector');
}

/**
 * Robust CSS selector for a container: a stable unique `#id`, else the shortest unique
 * selector from stable classes/attributes/tags, else an `nth-child` path.
 */
export function containerSelector(el: Element): Selector {
  const doc = el.ownerDocument;
  const id = el.getAttribute('id');
  if (id && isStableToken(id) && uniqueIn(doc, `#${cssEscape(id)}`, el)) {
    return css(`#${cssEscape(id)}`);
  }
  try {
    return css(findUnique(el));
  } catch {
    return css(buildPathSelector(el, doc.body ?? doc.documentElement));
  }
}

function dominantTag(items: Element[]): string {
  const counts = new Map<string, number>();
  for (const el of items) {
    const t = el.tagName.toLowerCase();
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? '*';
}

/**
 * Item selector relative to the container: `:scope > tag` when sibling extras are few
 * (so injected ads still show up as items), else `:scope > tag.shared.classes`.
 */
export function itemSelector(container: Element, items: Element[]): Selector {
  const tag = dominantTag(items);
  const shared = items
    .map((el) => stableClasses(el))
    .reduce<string[] | null>((acc, cls) => (acc ? acc.filter((c) => cls.includes(c)) : cls), null);
  const classes = (shared ?? [])
    .filter(isStableClass)
    .sort()
    .map((c) => `.${cssEscape(c)}`)
    .join('');
  const direct = items.every((el) => el.parentElement === container);
  if (!direct) return css(`:scope ${tag}${classes}`);
  const s1 = `:scope > ${tag}`;
  const set = new Set(items);
  const extra = elementChildren(container).filter(
    (c) => c.tagName.toLowerCase() === tag && !set.has(c),
  );
  if (extra.length <= 0.5 * items.length || !classes) return css(s1);
  return css(s1 + classes);
}

/**
 * `:scope > tag:nth-of-type(n) > …` from `root` (exclusive) to `el`: the last resort of the selectors
 * offered for an item's parts and links. Null when `el` isn't below `root`.
 */
export function positionalPath(root: Element, el: Element): string | null {
  const steps: string[] = [];
  let cur: Element | null = el;
  for (; cur && cur !== root; cur = cur.parentElement)
    steps.unshift(`${cur.localName}:nth-of-type(${childPosition(cur, true)})`);
  return cur && steps.length ? `:scope > ${steps.join(' > ')}` : null;
}

/** Options of `generateSelector`. */
export type GenerateOptions = {
  /** Make the selector relative to this ancestor (`:scope …`): its first match is the element. */
  root?: Element;
};

/**
 * A robust CSS selector for any element, built from stable ids, classes and attributes before
 * falling back to positions. Without `root` it matches only `el` in its document; with `root` it
 * is relative to `root` (for item-relative selectors such as permalinks, parts and fields) and its
 * first match inside `root` is `el`.
 */
export function generateSelector(el: Element, opts: GenerateOptions = {}): Selector {
  const root = opts.root;
  if (!root?.contains(el)) return containerSelector(el);
  if (root === el) return css(':scope');
  for (const c of simpleCandidates(el)) {
    if (queryFirst(css(`:scope ${c}`), root) === el) return css(`:scope ${c}`);
  }
  let path = levelSelector(el);
  for (let cur = el.parentElement; cur && cur !== root; cur = cur.parentElement) {
    for (const c of simpleCandidates(cur)) {
      const sel = `:scope ${c} ${path}`;
      if (queryFirst(css(sel), root) === el) return css(sel);
    }
    path = `${levelSelector(cur)} > ${path}`;
  }
  return css(`:scope > ${path}`);
}
