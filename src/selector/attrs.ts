import type { Selector } from '../types';

/** Attributes that name an element's role in an item, tried before classes in selectors. */
export const NAMING_ATTRS = ['data-testid', 'data-test', 'itemprop', 'role'];

/** A CSS `Selector`. */
export const css = (value: string): Selector => ({ type: 'css', value });

/** A CSS attribute value in double quotes. */
export const quoted = (v: string): string => `"${v.replace(/["\\]/g, '\\$&')}"`;

/** Headings: `h1`–`h6` and ARIA headings. */
export const HEADING = 'h1, h2, h3, h4, h5, h6, [role="heading"]';
