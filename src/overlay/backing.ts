import { getWindow } from '../env/dom';

/** The alpha of a computed colour (`rgba(…, a)` or `… / a)`); 1 when it has none. */
function alphaOf(color: string): number {
  if (!color || color === 'transparent') return 0;
  const a =
    /^rgba\(.*,\s*([\d.e-]+)\)$/.exec(color)?.[1] ?? /\/\s*([^)\s]+)\s*\)$/.exec(color)?.[1];
  if (a === undefined) return 1;
  if (a === 'none') return 0;
  return a.endsWith('%') ? Number.parseFloat(a) / 100 : Number.parseFloat(a);
}

/** The element's parent as it is rendered: through slots and out of shadow roots. */
function renderedParent(el: Element): Element | null {
  return el.assignedSlot ?? el.parentElement ?? (el.parentNode as ShadowRoot | null)?.host ?? null;
}

/** The element's own `background-color`, or '' when it paints none. */
export function ownBackground(el: Element): string {
  const cs = getWindow(el.ownerDocument)?.getComputedStyle?.(el);
  if (!cs || cs.getPropertyValue('display') === 'contents') return '';
  const color = cs.getPropertyValue('background-color');
  return alphaOf(color) ? color : '';
}

/**
 * The opaque colour seen behind an element's content, as CSS: its own background (`own`) and its
 * ancestors' up to the first opaque one, or the page's canvas, composited. `''` when `own` is
 * opaque already: the element hides what is behind it.
 */
export function backdropColor(el: Element, own: string): string {
  if (own && alphaOf(own) === 1) return '';
  const over = own ? [own] : [];
  let base = 'Canvas';
  for (let p = renderedParent(el); p; p = renderedParent(p)) {
    const color = ownBackground(p);
    if (!color) continue;
    if (alphaOf(color) === 1) {
      base = color;
      break;
    }
    over.push(color);
  }
  return over.reduceRight(
    (under, c) =>
      `color-mix(in srgb, rgb(from ${c} r g b / 1) ${Math.round(alphaOf(c) * 1e4) / 100}%, ${under})`,
    base,
  );
}
