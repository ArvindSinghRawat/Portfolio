import { describe, expect, it, vi } from 'vitest';
import { pagesAddress, withBase } from '../../../src/lib/site/address';
import { chooseVersion, chooseVersionScript, SLOW, SMALL_SCREEN, STORAGE_KEY } from '../../../src/lib/site/light-version';

describe('the address on GitHub Pages', () => {
  it('uses a folder for an ordinary repository', () => {
    expect(pagesAddress('Some-One/Portfolio')).toEqual({ site: 'https://some-one.github.io', base: '/Portfolio/' });
  });

  it('uses the root for a repository named after the owner', () => {
    expect(pagesAddress('Some-One/some-one.github.io')).toEqual({ site: 'https://some-one.github.io', base: '/' });
    expect(pagesAddress('Some-One/Some-One.github.io').base).toBe('/');
  });

  it('copes with a missing name', () => {
    expect(pagesAddress('')).toEqual({ site: 'https://.github.io', base: '//' });
  });

  it('joins paths with single slashes', () => {
    expect(withBase('blog/', '/Portfolio/')).toBe('/Portfolio/blog/');
    expect(withBase('//blog/', '/Portfolio//')).toBe('/Portfolio/blog/');
    expect(withBase('', '/')).toBe('/');
  });
});

interface Options {
  saved?: string | null;
  blocked?: boolean;
  connection?: { saveData?: boolean; effectiveType?: string };
  deviceMemory?: number;
  reducedData?: boolean;
  smallScreen?: boolean;
  /** Milliseconds since the visit began. */
  time?: number;
}

/** Runs the choice, and returns the classes that it removed. */
function choose(options: Options): string[] {
  return run(options).removed;
}

function run({ saved = null, blocked, connection, deviceMemory, reducedData = false, smallScreen = false, time = 300 }: Options) {
  const removed: string[] = [];
  const added: string[] = [];
  const fetched: object[] = [];
  const listeners: { type: string; capture: boolean; listener: (event: { target: unknown }) => void }[] = [];
  const getItem = vi.fn((_key: string) => {
    if (blocked) throw new Error('blocked');
    return saved;
  });
  chooseVersion(
    {
      localStorage: { getItem },
      matchMedia: (query) => ({
        matches: (query === '(prefers-reduced-data: reduce)' && reducedData) || (query === 'small' && smallScreen),
      }),
      performance: { now: () => time },
      navigator: { ...(connection && { connection }), ...(deviceMemory && { deviceMemory }) },
      document: {
        documentElement: {
          classList: { remove: (...names) => void removed.push(...names), add: (...names) => void added.push(...names) },
        },
        createElement: (tag) => ({ tag }),
        head: { append: (element: object) => void fetched.push(element) },
      },
      addEventListener: (type, listener, capture) => void listeners.push({ type, listener, capture }),
    },
    STORAGE_KEY,
    'small',
    2500,
    '/font.woff2',
  );
  expect(getItem).toHaveBeenCalledWith('light-version');
  return { removed, added, listeners, fetched };
}
const FULL = ['no-js', 'lite'];
const LIGHT = ['no-js'];

describe('choosing the light version', () => {
  it.each<[string, Options, string[]]>([
    ['an ordinary computer', {}, FULL],
    ['a fast connection', { connection: { effectiveType: '4g', saveData: false }, deviceMemory: 4 }, FULL],
    ['data saver', { connection: { saveData: true } }, LIGHT],
    ['a 3G connection', { connection: { effectiveType: '3g' } }, LIGHT],
    ['a slow 2G connection', { connection: { effectiveType: 'slow-2g' } }, LIGHT],
    ['2 GB of memory', { deviceMemory: 2 }, LIGHT],
    ['a request for less data', { reducedData: true }, LIGHT],
    ['a slow start', { time: 2501 }, LIGHT],
    ['a start just in time', { time: 2500 }, FULL],
    ['a slow start, but a saved choice of full', { time: 9000, saved: 'off' }, FULL],
    ['a very small screen', { smallScreen: true }, LIGHT],
    ['a very small screen, even with a saved choice of full', { smallScreen: true, saved: 'off' }, LIGHT],
    ['blocked storage', { blocked: true }, FULL],
    ['a saved choice of light', { saved: 'on' }, LIGHT],
    ['a saved choice of full on a small device', { saved: 'off', deviceMemory: 1 }, FULL],
  ])('%s', (_name, options, expected) => {
    expect(choose(options)).toEqual(expected);
  });
});

describe('fetching the web font early', () => {
  it('happens in the full version', () => {
    expect(run({}).fetched).toEqual([
      { tag: 'link', rel: 'preload', as: 'font', type: 'font/woff2', crossOrigin: '', href: '/font.woff2' },
    ]);
  });

  it('never happens in the light version', () => {
    expect(run({ saved: 'on' }).fetched).toEqual([]);
  });
});

describe('when a script fails to load', () => {
  it('goes back to the light version and hides its switch', () => {
    const { added, listeners } = run({});
    expect(listeners.map(({ type, capture }) => [type, capture])).toEqual([['error', true]]);
    listeners[0]!.listener({ target: { tagName: 'SCRIPT' } });
    expect(added).toEqual(['lite', 'no-js']);
  });

  it('ignores other errors', () => {
    const { added, listeners } = run({});
    for (const target of [{ tagName: 'IMG' }, {}, null]) listeners[0]!.listener({ target });
    expect(added).toEqual([]);
  });

  it('ignores the analytics script, which ad blockers stop', () => {
    const { added, listeners } = run({});
    listeners[0]!.listener({ target: { tagName: 'SCRIPT', async: true } });
    expect(added).toEqual([]);
  });

  it('does not watch in the light version, which needs no script', () => {
    expect(run({ saved: 'on' }).listeners).toEqual([]);
  });
});

it('turns the choice into a script that runs straight away', () => {
  const script = chooseVersionScript('/font.woff2');
  expect(script).toMatch(/^\(function chooseVersion\(/);
  expect(script.endsWith(`)(window,"light-version","${SMALL_SCREEN}",2500,"/font.woff2")`)).toBe(true);
  expect(SMALL_SCREEN).toBe('(max-width: 599px) and (max-height: 480px), (max-height: 340px)');
  expect(SLOW).toEqual({ startMs: 2500, loadMs: 6000 });
});
