/** Chooses between the full site and the light version for small devices and slow networks. */

export const STORAGE_KEY = 'light-version';

/**
 * Screens too small for the pinned opening, such as a desktop at 400% zoom. They always start
 * with the light version, where all of the text can be reached by scrolling.
 */
export const SMALL_SCREEN = '(max-width: 599px) and (max-height: 480px), (max-height: 340px)';

/** Not every browser reports the connection or memory, so slowness is also measured. */
export const SLOW = {
  /** Time until the page head is read. Longer means a slow connection. */
  startMs: 2500,
  /** Time until the page's script runs. Longer means a slow connection or device. */
  loadMs: 6000,
} as const;

interface VisitorDevice {
  localStorage: Pick<Storage, 'getItem'>;
  matchMedia: (query: string) => { matches: boolean };
  navigator: { connection?: { saveData?: boolean; effectiveType?: string }; deviceMemory?: number };
  performance: { now: () => number };
  document: {
    documentElement: { classList: Pick<DOMTokenList, 'add' | 'remove'> };
    createElement: (tag: 'link') => object;
    head: { append: (element: never) => void };
  };
  addEventListener: (type: 'error', listener: (event: { target: unknown }) => void, capture: boolean) => void;
}

/**
 * Pages are built as the light version. This runs in the head, before anything is painted, and
 * switches capable devices to the full site. Those also start fetching the web font here, so that
 * it arrives before the text is shown. The light version never fetches it.
 *
 * It is copied into the page as text, so it must not use anything from outside its own body.
 */
export function chooseVersion(
  device: VisitorDevice,
  storageKey: string,
  smallScreen: string,
  slowStartMs: number,
  font: string,
): void {
  let saved: string | null = null;
  try {
    saved = device.localStorage.getItem(storageKey);
  } catch {
    // Storage is blocked: decide from the device alone.
  }
  const { connection = {}, deviceMemory = 8 } = device.navigator;
  const chosen = saved
    ? saved === 'on'
    : !!connection.saveData ||
      /2g|3g/.test(connection.effectiveType || '') ||
      deviceMemory <= 2 ||
      device.matchMedia('(prefers-reduced-data: reduce)').matches ||
      device.performance.now() > slowStartMs;
  const light = chosen || device.matchMedia(smallScreen).matches;
  const { classList } = device.document.documentElement;
  classList.remove('no-js');
  if (light) return;
  classList.remove('lite');
  const preload = { rel: 'preload', as: 'font', type: 'font/woff2', crossOrigin: '', href: font };
  device.document.head.append(Object.assign(device.document.createElement('link'), preload) as never);
  // The full version needs its script. If a script fails to load, go back to the light version,
  // which is complete without one. Its switch is hidden, because nothing would answer it.
  device.addEventListener(
    'error',
    (event) => {
      const { tagName, async } = (event.target ?? {}) as { tagName?: string; async?: boolean };
      // Google's analytics script is async, and the page does not need it. Ad blockers often stop it.
      if (tagName === 'SCRIPT' && !async) classList.add('lite', 'no-js');
    },
    true,
  );
}

/** The same function as a script for the page head. */
export const chooseVersionScript = (font: string): string =>
  `(${chooseVersion})(window,${JSON.stringify([STORAGE_KEY, SMALL_SCREEN, SLOW.startMs, font]).slice(1, -1)})`;
