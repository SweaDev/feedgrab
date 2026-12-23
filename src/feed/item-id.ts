import { canonicalUrl, findPermalink } from '../detect/permalink';
import { HASH_PART, hashString, longHash } from '../env/hash';
import { normalizeText, textLength } from '../env/text';
import type { Selector } from '../types';

const PREFIX = 'i_';

/** Which ids to give: long ones, or with `shortIds` the ones feedgrab gave before 0.16. */
export type IdOptions = { shortIds?: boolean };

const idOf = (key: string, opts: IdOptions = {}) =>
  PREFIX + (opts.shortIds ? hashString(key) : longHash(key));

/** The id of an item whose canonical permalink is `url` (as `canonicalUrl` returns it). */
export const permalinkId = (url: string, opts?: IdOptions): string => idOf(`L|${url}`, opts);

/**
 * The short form of an item id, as feedgrab gave it before 0.16 and gives it with `shortIds`: the
 * start of the long id of the same item. A short id is returned as it is.
 */
export const shortItemId = (id: string): string => id.slice(0, PREFIX.length + HASH_PART);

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
  opts: IdOptions & {
    baseUrl?: string;
    descriptor?: PermalinkRules;
    ignoreParams?: readonly string[];
  } = {},
): string | null {
  const d = opts.descriptor;
  const drop = [...(d?.permalinkIgnore ?? []), ...(opts.ignoreParams ?? [])];
  const c = canonicalUrl(url, opts.baseUrl ?? url, d?.permalinkParams, drop);
  return c ? permalinkId(c, opts) : null;
}

/** An item's id and the canonical permalink it is based on (unset for text-hash ids). */
export type ItemIdentity = { id: string; permalink?: string };

/** How `itemIdentity` reads an item: its descriptor's permalink and rules, and the text minimum. */
export type IdentityOptions = IdOptions &
  PermalinkRules & { permalink?: Selector; minItemTextLength?: number };

/**
 * Stable identity: a hash of the canonical permalink (from `permalink` when it finds a link, else
 * the heuristic; keeping only `permalinkParams` when given, else dropping `permalinkIgnore` too),
 * else of the text (when it has at least `minItemTextLength` characters), else null (a placeholder).
 */
export function itemIdentity(
  el: Element,
  baseUrl: string,
  opts: IdentityOptions = {},
): ItemIdentity | null {
  const link = findPermalink(el, baseUrl, opts.permalink);
  const href = link?.getAttribute('href') ?? '';
  const url = link && canonicalUrl(href, baseUrl, opts.permalinkParams, opts.permalinkIgnore);
  if (url) return { id: permalinkId(url, opts), permalink: url };
  if (textLength(el) < (opts.minItemTextLength ?? 10)) return null;
  return { id: idOf(`T|${normalizeText(el, 500)}`, opts) };
}
