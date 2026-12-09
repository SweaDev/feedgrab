/** Window behind a document, or null (parsed/detached documents may have none). */
export function getWindow(doc: Document): (Window & typeof globalThis) | null {
  return (doc.defaultView as (Window & typeof globalThis) | null) ?? null;
}

/** Element check that works across realms. */
export function isElement(n: unknown): n is Element {
  return typeof n === 'object' && n !== null && (n as Node).nodeType === 1;
}

/** Attribute marking a node feedgrab added to the page for its UI (never part of a feed). */
export const OVERLAY_ATTR = 'data-feedgrab-overlay';

/** True for an overlay host feedgrab added (`openOverlay`, `overlayItem`). */
export function isOverlayHost(n: unknown): boolean {
  return isElement(n) && n.hasAttribute(OVERLAY_ATTR);
}

/** Element children as an array, without overlay hosts (they are never page content). */
export function elementChildren(el: Element): Element[] {
  return Array.from(el.children).filter((c) => !c.hasAttribute(OVERLAY_ATTR));
}

/**
 * 1-based position of `el` among its parent's element children, overlay hosts included, as CSS
 * `:nth-child` (or `:nth-of-type` with `ofType`) counts it.
 */
export function childPosition(el: Element, ofType = false): number {
  const parent = el.parentElement;
  if (!parent) return 1;
  const siblings = Array.from(parent.children);
  return (ofType ? siblings.filter((c) => c.localName === el.localName) : siblings).indexOf(el) + 1;
}

const layoutCache = new WeakMap<Document, boolean>();

/**
 * True when the document is rendered (real layout boxes). `true` is cached per document; `false`
 * only for parsed documents, so a page probed before it lays out (`document_start`) is measured again.
 */
export function hasLayout(doc: Document): boolean {
  const cached = layoutCache.get(doc);
  if (cached !== undefined) return cached;
  let result = false;
  try {
    const body = doc.body;
    if (body && typeof body.getBoundingClientRect === 'function') {
      const w1 = body.getBoundingClientRect().width;
      const w2 = doc.documentElement?.getBoundingClientRect().width ?? 0;
      result = w1 > 0 || w2 > 0;
    }
  } catch {
    result = false;
  }
  if (result || isParsedDocument(doc)) layoutCache.set(doc, result);
  return result;
}

/** Hidden by markup alone: `hidden`, `aria-hidden="true"`, or inline display/visibility. */
export function isHiddenStatic(el: Element): boolean {
  if (el.hasAttribute('hidden')) return true;
  if (el.getAttribute('aria-hidden') === 'true') return true;
  const style = (el as HTMLElement).style;
  if (!style) return false;
  return style.display === 'none' || style.visibility === 'hidden';
}

/** Hidden in the rendered page. Only meaningful when `hasLayout`. */
export function isHiddenRendered(el: Element): boolean {
  const win = el.ownerDocument ? getWindow(el.ownerDocument) : null;
  if (!win || typeof win.getComputedStyle !== 'function') return isHiddenStatic(el);
  const cs = win.getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden') return true;
  const r = el.getBoundingClientRect();
  return r.width === 0 && r.height === 0;
}

/** Tags (lowercase `localName`) never considered as feeds or items. */
export const IGNORED_TAGS = new Set([
  'script',
  'style',
  'noscript',
  'template',
  'head',
  'meta',
  'link',
  'svg',
  'path',
  'iframe',
  'object',
  'embed',
  'canvas',
]);

/** True for an element that is never a feed or an item (`IGNORED_TAGS`). */
export const isIgnoredTag = (el: Element): boolean => IGNORED_TAGS.has(el.localName.toLowerCase());

/** Tag set on documents created by `parseHtml`. */
export const PARSED_DOCUMENT = Symbol.for('feedgrab.parsed');

/** True for documents created by `parseHtml`. */
export function isParsedDocument(doc: Document): boolean {
  return (doc as unknown as Record<symbol, unknown>)[PARSED_DOCUMENT] === true;
}
