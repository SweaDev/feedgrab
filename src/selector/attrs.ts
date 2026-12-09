/** Attributes that name an element's role in an item, tried before classes in selectors. */
export const NAMING_ATTRS = ['data-testid', 'data-test', 'itemprop', 'role'];

/** A CSS attribute value in double quotes. */
export const quoted = (v: string): string => `"${v.replace(/["\\]/g, '\\$&')}"`;
