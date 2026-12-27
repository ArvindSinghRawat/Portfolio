import { describe, expect, it, vi } from 'vitest';
import { pagesAddress, withBase } from '../../../src/lib/site/address';
import { chooseVersion, chooseVersionScript, STORAGE_KEY } from '../../../src/lib/site/light-version';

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
}

/** Runs the choice, and returns the classes that it removed. */
function choose({ saved = null, blocked, connection, deviceMemory, reducedData = false }: Options): string[] {
  const removed: string[] = [];
  const getItem = vi.fn((_key: string) => {
    if (blocked) throw new Error('blocked');
    return saved;
  });
  chooseVersion(
    {
      localStorage: { getItem },
      matchMedia: (query) => ({ matches: query === '(prefers-reduced-data: reduce)' && reducedData }),
      navigator: { ...(connection && { connection }), ...(deviceMemory && { deviceMemory }) },
      document: { documentElement: { classList: { remove: (...names) => void removed.push(...names) } } },
    },
    STORAGE_KEY,
  );
  expect(getItem).toHaveBeenCalledWith('light-version');
  return removed;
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
    ['blocked storage', { blocked: true }, FULL],
    ['a saved choice of light', { saved: 'on' }, LIGHT],
    ['a saved choice of full on a small device', { saved: 'off', deviceMemory: 1 }, FULL],
  ])('%s', (_name, options, expected) => {
    expect(choose(options)).toEqual(expected);
  });
});

it('turns the choice into a script that runs straight away', () => {
  const script = chooseVersionScript();
  expect(script).toMatch(/^\(function chooseVersion\(/);
  expect(script.endsWith(')(window,"light-version")')).toBe(true);
});
