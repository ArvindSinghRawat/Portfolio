/** Chooses between the full site and the light version for small devices and slow networks. */

export const STORAGE_KEY = 'light-version';

interface VisitorDevice {
  localStorage: Pick<Storage, 'getItem'>;
  matchMedia: (query: string) => { matches: boolean };
  navigator: { connection?: { saveData?: boolean; effectiveType?: string }; deviceMemory?: number };
  document: { documentElement: { classList: Pick<DOMTokenList, 'add' | 'remove'> } };
  addEventListener: (type: 'error', listener: (event: { target: unknown }) => void, capture: boolean) => void;
}

/**
 * Pages are built as the light version. This runs in the head, before anything is painted, and
 * switches capable devices to the full site.
 *
 * It is copied into the page as text, so it must not use anything from outside its own body.
 */
export function chooseVersion(device: VisitorDevice, storageKey: string): void {
  let saved: string | null = null;
  try {
    saved = device.localStorage.getItem(storageKey);
  } catch {
    // Storage is blocked: decide from the device alone.
  }
  const { connection = {}, deviceMemory = 8 } = device.navigator;
  const light = saved
    ? saved === 'on'
    : !!connection.saveData ||
      /2g|3g/.test(connection.effectiveType || '') ||
      deviceMemory <= 2 ||
      device.matchMedia('(prefers-reduced-data: reduce)').matches;
  const { classList } = device.document.documentElement;
  classList.remove('no-js');
  if (light) return;
  classList.remove('lite');
  // The full version needs its script. If a script fails to load, go back to the light version,
  // which is complete without one. Its switch is hidden, because nothing would answer it.
  device.addEventListener(
    'error',
    (event) => {
      if ((event.target as { tagName?: string } | null)?.tagName === 'SCRIPT') classList.add('lite', 'no-js');
    },
    true,
  );
}

/** The same function as a script for the page head. */
export const chooseVersionScript = (): string => `(${chooseVersion})(window,${JSON.stringify(STORAGE_KEY)})`;
