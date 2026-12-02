import { getWindow, hasLayout, OVERLAY_ATTR } from '../env/dom';

/** A host's own layer inside one page element, from `overlayItem`. */
export type ItemOverlay = {
  /** The `<div data-feedgrab-overlay>` appended to the element. */
  host: HTMLElement;
  /** Its open shadow root, where the host draws. */
  root: ShadowRoot;
  /** Puts the layer back if the page dropped it, and re-aligns it with the element. */
  sync(): void;
  /** Removes the layer from the element. */
  remove(): void;
};

const HOST_STYLE =
  'all:initial;display:block;position:absolute;box-sizing:border-box;margin:0;' +
  'width:0;height:0;pointer-events:none;';

/**
 * Covers `el` with a layer of the host's own (a `<div data-feedgrab-overlay>` with an open shadow
 * root, appended as its last child). The layer is part of the page's own layout: it scrolls with
 * the element in any scroller, and the page's headers and menus stay above it. It ignores the
 * pointer, and feedgrab never reads it as feed content. Aligned to the element's border box
 * while it resizes (no-op without layout).
 * @example const { root } = overlayItem(item.element, { attr: 'data-my-veil' });
 */
export function overlayItem(el: Element, opts: { attr?: string } = {}): ItemOverlay {
  const doc = el.ownerDocument;
  const host = doc.createElement('div');
  host.setAttribute(OVERLAY_ATTR, '');
  if (opts.attr) host.setAttribute(opts.attr, '');
  host.setAttribute('style', HOST_STYLE);
  const root = host.attachShadow({ mode: 'open' });
  el.appendChild(host);
  const layout = hasLayout(doc);
  let removed = false;

  // Absolute with no offsets keeps the layer at its static position, so it moves with the
  // element; the margins then shift it onto the element's border box.
  const align = () => {
    if (removed || !layout || !el.isConnected) return;
    const r = el.getBoundingClientRect();
    const s = host.style;
    s.width = `${r.width}px`;
    s.height = `${r.height}px`;
    const h = host.getBoundingClientRect();
    s.marginLeft = `${(Number.parseFloat(s.marginLeft) || 0) + r.left - h.left}px`;
    s.marginTop = `${(Number.parseFloat(s.marginTop) || 0) + r.top - h.top}px`;
  };
  const Observer = getWindow(doc)?.ResizeObserver;
  const resize = layout && Observer ? new Observer(align) : undefined;
  resize?.observe(el);
  align();

  return {
    host,
    root,
    sync() {
      if (removed) return;
      if (host.parentNode !== el) el.appendChild(host);
      align();
    },
    remove() {
      removed = true;
      resize?.disconnect();
      host.remove();
    },
  };
}
