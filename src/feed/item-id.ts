import { canonicalUrl, findPermalink } from '../detect/permalink';
import { hashString } from '../env/hash';
import { normalizeText, textLength } from '../env/text';
import type { Selector } from '../types';

export { canonicalUrl, findPermalink };

/** The id of an item whose canonical permalink is `url` (as `canonicalUrl` returns it). */
export const permalinkId = (url: string) => `i_${hashString(`L|${url}`)}`;

/** The permalink rules of a descriptor that `itemIdFor` applies. */
export type PermalinkRules = {
  permalinkParams?: readonly string[];
  permalinkIgnore?: readonly string[];
};

/**
 * The id a feed gives an item whose link is `url`: under the descriptor's `permalinkParams` (only
 * these params are kept) or else its `permalinkIgnore` plus the host's `ignoreParams` (dropped).
 * Null when `url` is not a URL. Hosts use it to find a stored item from a link or an open page.
 * @example itemIdFor('https://x.test/watch?v=1&pp=2', { descriptor: { permalinkParams: ['v'] } })
 */
export function itemIdFor(
  url: string,
  opts: { baseUrl?: string; descriptor?: PermalinkRules; ignoreParams?: readonly string[] } = {},
): string | null {
  const d = opts.descriptor;
  const drop = [...(d?.permalinkIgnore ?? []), ...(opts.ignoreParams ?? [])];
  const c = canonicalUrl(url, opts.baseUrl ?? url, d?.permalinkParams, drop);
  return c ? permalinkId(c) : null;
}

/** An item's id and the canonical permalink it is based on (unset for text-hash ids). */
export type ItemIdentity = { id: string; permalink?: string };

/**
 * Stable identity: a hash of the canonical permalink (from `permalink` when it finds a link,
 * else the heuristic; keeping only `params` when given, else dropping `ignore` too), else of the text (when it has at least `minItemTextLength`
 * characters), else null (a placeholder).
 */
export function itemIdentity(
  el: Element,
  baseUrl: string,
  minItemTextLength = 10,
  permalink?: Selector,
  params?: readonly string[],
  ignore?: readonly string[],
): ItemIdentity | null {
  const link = findPermalink(el, baseUrl, permalink);
  const url = link ? canonicalUrl(link.getAttribute('href') ?? '', baseUrl, params, ignore) : null;
  if (url) return { id: permalinkId(url), permalink: url };
  if (textLength(el) >= minItemTextLength)
    return { id: `i_${hashString(`T|${normalizeText(el, 500)}`)}` };
  return null;
}

/** Stable item id (see `itemIdentity`). */
export function itemId(
  el: Element,
  baseUrl: string,
  minItemTextLength = 10,
  permalink?: Selector,
  params?: readonly string[],
): string | null {
  return itemIdentity(el, baseUrl, minItemTextLength, permalink, params)?.id ?? null;
}
