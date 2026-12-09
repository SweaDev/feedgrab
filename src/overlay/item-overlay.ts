import { getWindow, OVERLAY_ATTR } from '../env/dom';

/** A host's own layer inside one page element, from `overlayItem`. */
export type ItemOverlay = {
  /** The `<div data-feedgrab-overlay>` appended to the element. */
  host: HTMLElement;
  /** Its open shadow root, where the host draws. */
  root: ShadowRoot;
  /** Puts the layer back if the page dropped it, and its styles on the element if they were reset. */
  sync(): void;
  /** Removes the layer from the element, and the element's styles when it was the last layer. */
  remove(): void;
  /**
   * Whether the layer takes the pointer: hovers and presses land on it instead of the element's
   * content, and presses and clicks stop at the layer (hover events still bubble, retargeted to it);
   * clicks follow no link, also when the element is or sits in one.
   */
  block(on: boolean): void;
};

const HOST_STYLE =
  'all:initial;display:block;position:absolute;z-index:2147483647;box-sizing:border-box;' +
  'pointer-events:none;';

/** Presses and clicks a blocking layer keeps from the page. */
const PRESSES = [
  'pointerdown',
  'pointerup',
  'mousedown',
  'mouseup',
  'click',
  'auxclick',
  'dblclick',
  'contextmenu',
  'touchstart',
  'touchend',
];
/** Clicks whose default (following a link the item is, or sits in) a blocking layer prevents. */
const CLICKS = new Set(['click', 'auxclick', 'dblclick']);
const stop = (e: Event) => {
  e.stopPropagation();
  if (CLICKS.has(e.type)) e.preventDefault();
};

/** Per property: the inline value and priority the element had, and the value the layer set. */
type Held = { n: number; had: boolean; saved: Record<string, [string, string, string]> };

/** Elements that hold layers, with the inline styles they had before the first one. */
const held = new WeakMap<Element, Held>();

/** The style changes on the element: `[property, value, keep it when computed is]`. */
const PROPS = [
  ['position', 'relative', /^(?!static$)./],
  ['isolation', 'isolate', /^isolate$/],
] as const;

/** Displays that put a box inside its parent's lines (or none): not block-level. */
const NOT_BLOCK = /^(inline|contents|none|$)/;

/**
 * An inline element split around a block child (an `<a>` wrapping a card): its fragments next to
 * the block are empty, and Firefox builds an absolute child's containing block from them, so the
 * layer would be 0 px wide. As a block it lays out the same and holds the layer.
 */
function splitInline(el: Element, host: Element, display: (e: Element) => string): boolean {
  if (display(el) !== 'inline') return false;
  for (const c of Array.from(el.children))
    if (c !== host && !NOT_BLOCK.test(display(c))) return true;
  return false;
}

/**
 * Makes the element the layer's containing block and its own stacking context (a block, when it
 * is an inline holding blocks), and stretches the layer from the padding box to the border box.
 */
function hold(el: Element, h: Held, host: HTMLElement): void {
  const s = (el as HTMLElement).style;
  const win = getWindow(el.ownerDocument);
  const cs = win?.getComputedStyle?.(el);
  const get = (p: string) => cs?.getPropertyValue(p) ?? '';
  const set = (p: string, v: string) => {
    h.saved[p] ??= [s.getPropertyValue(p), s.getPropertyPriority(p), v];
    s.setProperty(p, v);
  };
  if (s) {
    for (const [p, v, keep] of PROPS) if (!keep.test(get(p))) set(p, v);
    const display = (e: Element) => win?.getComputedStyle?.(e).getPropertyValue('display') ?? '';
    if (splitInline(el, host, display)) set('display', 'block');
  }
  for (const side of ['top', 'right', 'bottom', 'left'])
    host.style.setProperty(side, `${-(Number.parseFloat(get(`border-${side}-width`)) || 0)}px`);
}

function release(el: Element, h: Held): void {
  const s = (el as HTMLElement).style;
  // A value the page set since stays.
  for (const [p, [v, prio, ours]] of Object.entries(h.saved))
    if (s?.getPropertyValue(p) === ours) s.setProperty(p, v, prio);
  if (!h.had && !el.getAttribute('style')) el.removeAttribute('style');
}

/**
 * Covers `el` with a layer of the host's own (a `<div data-feedgrab-overlay>` with an open shadow
 * root, appended as its last child). The layer is pure CSS (`position: absolute; inset: 0`), so
 * nothing is measured: it covers the element in any layout and scrolls with it in any scroller.
 * While a layer is on it, the element gets `position: relative` (when it was static) and
 * `isolation: isolate` (and `display: block` when it is an inline holding blocks, such as an `<a>`
 * around a card, whose box would otherwise not cover them), so the layer paints above the element's own parts while the page's headers
 * and menus stay above both; `remove()` puts back its inline styles. The layer ignores the pointer
 * unless `block` is set (or `block(true)` called): then the element's content can't be hovered or
 * clicked through it, while controls the host draws in the layer still work. feedgrab never reads
 * the layer as feed content. An element with `display: contents` has no box to cover.
 * @example const { root } = overlayItem(item.element, { attr: 'data-my-veil' });
 */
export function overlayItem(
  el: Element,
  opts: { attr?: string; block?: boolean } = {},
): ItemOverlay {
  const doc = el.ownerDocument;
  const host = doc.createElement('div');
  host.setAttribute(OVERLAY_ATTR, '');
  if (opts.attr) host.setAttribute(opts.attr, '');
  host.setAttribute('style', HOST_STYLE);
  const root = host.attachShadow({ mode: 'open' });
  const h = held.get(el) ?? { n: 0, had: el.hasAttribute('style'), saved: {} };
  held.set(el, h);
  h.n++;
  el.appendChild(host);
  hold(el, h, host);
  let removed = false;
  const block = (on: boolean) => {
    host.style.pointerEvents = on ? 'auto' : 'none';
    for (const t of PRESSES) host[on ? 'addEventListener' : 'removeEventListener'](t, stop);
  };
  if (opts.block) block(true);

  return {
    host,
    root,
    sync() {
      if (removed) return;
      if (host.parentNode !== el) el.appendChild(host);
      hold(el, h, host);
    },
    remove() {
      if (removed) return;
      removed = true;
      host.remove();
      if (--h.n) return;
      held.delete(el);
      release(el, h);
    },
    block,
  };
}
