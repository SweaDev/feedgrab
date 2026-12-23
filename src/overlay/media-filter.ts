import { OVERLAY_ATTR } from '../env/dom';

/** Marks an item whose media is filtered; the filter itself is in `MEDIA_FILTER_VAR`. */
export const MEDIA_ATTR = 'data-feedgrab-media';
export const MEDIA_FILTER_VAR = '--fd-media-filter';

/**
 * Not `picture` (its `img` would be filtered twice), nor a background image around other media.
 * A layer's own host is skipped: its expanded `all: initial` can name `background-image`.
 */
const CSS = `[${MEDIA_ATTR}] :is(img, video, canvas, iframe, embed, object, svg:has(image), [style*="background-image"]:not([${OVERLAY_ATTR}], :has(img, video, canvas, iframe))) { filter: var(${MEDIA_FILTER_VAR}) !important; }`;

/** The shared style of each root that holds filtered items, and those items. */
const sheets = new WeakMap<Node, { style: HTMLElement; users: Set<Element> }>();

/** Puts the shared media style in the item's document or shadow root; returns that root. */
export function useMediaStyle(el: Element): Node {
  const doc = el.ownerDocument;
  const top = el.getRootNode();
  const root = (top as ShadowRoot).host ? top : doc;
  let sheet = sheets.get(root);
  if (!sheet) {
    const style = doc.createElement('style');
    style.setAttribute(OVERLAY_ATTR, '');
    style.textContent = CSS;
    sheet = { style, users: new Set() };
    sheets.set(root, sheet);
  }
  sheet.users.add(el);
  const at = root === doc ? (doc.head ?? doc.documentElement) : root;
  if (sheet.style.getRootNode() !== root) at.appendChild(sheet.style);
  return root;
}

/** Takes the item off the root's shared style, which goes with its last item. */
export function dropMediaStyle(el: Element, root: Node): void {
  const sheet = sheets.get(root);
  if (!sheet?.users.delete(el) || sheet.users.size) return;
  sheet.style.remove();
  sheets.delete(root);
}
