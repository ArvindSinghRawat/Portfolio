/** Finds an element that the page always has. */
export function find<T extends Element = HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`The page has no ${selector}`);
  return element;
}

export const isLight = (): boolean => document.documentElement.classList.contains('lite');

/**
 * True when captions sit beside the drawing: on large screens, and on phones held sideways or
 * laptops zoomed in. Story.astro repeats this query in its styles.
 */
export const WIDE = '(min-width: 821px), (min-width: 600px) and (orientation: landscape)';
export const isWide = (): boolean => matchMedia(WIDE).matches;
