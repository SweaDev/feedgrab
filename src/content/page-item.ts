import { canonicalUrl } from '../detect/permalink';
import { checkDescriptor } from '../feed/check';
import { permalinkId } from '../feed/item-id';
import { hostSpecificity, matchProfile } from '../profile/match';
import type {
  FeedDescriptor,
  PageDescription,
  PageItem,
  PageItemOptions,
  SiteProfile,
} from '../types';
import { describePage } from './page';

/** A feed page shows at least this many items of one of its profile's feeds. */
const MIN_FEED_ITEMS = 2;

function hostProfiles(url: string, profiles: readonly SiteProfile[]): SiteProfile[] {
  try {
    const u = new globalThis.URL(url);
    return profiles.filter((p) => hostSpecificity(p.hostname, u) > 0);
  } catch {
    return [];
  }
}

/** The page's role in a feed: an item of the host's feeds when it describes one item. */
function isItemPage(doc: Document, content: PageDescription): boolean {
  if (content.confidence >= 0.95 || content.media) return true;
  // A stale head's og:type is another page's.
  if (content.stale) return false;
  const ogType = doc.querySelector('meta[property="og:type"]')?.getAttribute('content')?.trim();
  return !!ogType && ogType.toLowerCase() !== 'website';
}

function feedOf(doc: Document, url: string, profiles: SiteProfile[]): PageItem['feed'] {
  const profile = profiles.length ? matchProfile(url, profiles) : undefined;
  for (const d of profile?.feeds ?? []) {
    const check = checkDescriptor(doc, d, { baseUrl: url });
    if (check.items.length >= MIN_FEED_ITEMS)
      return { descriptorId: d.id, type: check.type, items: check.items.length };
  }
  return undefined;
}

/**
 * Describes the page a host has open as something it can save like a feed item: what kind of page
 * it is for the host's profiles (`feed`, an `item` of a feed, or a plain `page`), the item id a
 * feed would give it under each descriptor's permalink rules, and its content (`describePage`).
 * Read-only and deterministic; never fetches.
 * @example const page = describePageItem(document, location.href, { profiles })
 */
export function describePageItem(doc: Document, url: string, opts: PageItemOptions = {}): PageItem {
  const content = describePage(doc, url);
  const profiles = hostProfiles(url, opts.profiles ?? []);
  const descriptors: (FeedDescriptor | undefined)[] = [
    ...profiles.flatMap((p) => p.feeds),
    undefined,
  ];
  const ids: string[] = [];
  for (const d of descriptors) {
    const keep = d?.permalinkParams;
    const drop = [...(d?.permalinkIgnore ?? []), ...(opts.ignoreParams ?? [])];
    for (const u of [url, content.url]) {
      const c = canonicalUrl(u, u, keep, drop);
      const id = c ? permalinkId(c) : undefined;
      if (id && !ids.includes(id)) ids.push(id);
    }
  }
  if (ids.length === 0) ids.push(permalinkId(content.url));
  const feed = feedOf(doc, url, profiles);
  const role: PageItem['role'] = feed
    ? 'feed'
    : profiles.length && isItemPage(doc, content)
      ? 'item'
      : 'page';
  return {
    role,
    id: ids[0] as string,
    ids,
    url: content.url,
    ...(feed && { feed }),
    content,
  };
}
