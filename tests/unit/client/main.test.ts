// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { find } from '../../../src/client/dom';
import { SMALL_SCREEN } from '../../../src/lib/site/light-version';
import { buildPage, measure, scrollPage, setScreen } from './page';

const startHero = vi.hoisted(() => vi.fn());
vi.mock('../../../src/client/hero', () => ({ startHero }));

let resized: () => void;
let watched: string[];
let frames: Map<number, () => void>;
let lastFrame: number;
let fontsReady: () => void;
let queries: ReturnType<typeof setScreen>;
let listeners: Record<string, { listener: () => void; options: unknown }>;
const portrait = () => find<HTMLImageElement>('#portrait').getAttribute('src');
const switches = () => document.querySelectorAll<HTMLButtonElement>('.version-switch');
const lineHeight = () => find<SVGElement>('#route').style.height;

async function start(options: { light?: boolean } = {}) {
  buildPage(options);
  vi.resetModules();
  await import('../../../src/client/main');
  await vi.dynamicImportSettled();
}

/** Starts the page, and lets the browser report its first measurements. */
async function startAndMeasure(options: { light?: boolean } = {}) {
  await start(options);
  resized();
  frames.forEach((frame) => frame());
  frames.clear();
}

beforeEach(() => {
  localStorage.clear();
  startHero.mockReset();
  watched = [];
  frames = new Map();
  lastFrame = 0;
  listeners = {};
  queries = setScreen(1000, 800, true);
  vi.stubGlobal('addEventListener', (type: string, listener: () => void, options?: unknown) => {
    listeners[type] = { listener, options };
  });
  vi.stubGlobal('requestAnimationFrame', (next: () => void) => (frames.set(++lastFrame, next), lastFrame));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) {
      resized = callback;
    }
    observe = (element: Element) => void watched.push(`watch ${element.id}`);
    unobserve = (element: Element) => void watched.push(`ignore ${element.id}`);
  });
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: { then: (callback: () => void) => (fontsReady = callback) } },
  });
  Element.prototype.scrollIntoView = vi.fn();
});

describe('the full site', () => {
  it('loads the large photo, draws the line and starts the scene once', async () => {
    await startAndMeasure();
    expect(portrait()).toBe('large.webp');
    expect(lineHeight()).toBe('5000px');
    expect(startHero).toHaveBeenCalledOnce();
    expect(startHero.mock.calls[0]![0]).toMatchObject({ matches: false });
  });

  it('waits for the browser to measure the page before the first layout', async () => {
    await start();
    expect(lineHeight()).toBe('');
    expect(watched).toEqual(['watch page']);
    resized();
    expect(lineHeight()).toBe('5000px');
    // The layout changed the page's height itself, so that change is not reported back at once.
    expect(watched).toEqual(['watch page', 'ignore page']);
    frames.forEach((frame) => frame());
    expect(watched).toEqual(['watch page', 'ignore page', 'watch page']);
  });

  it('follows the scroll without blocking it', async () => {
    await startAndMeasure();
    scrollPage(2000);
    listeners.scroll!.listener();
    expect(find<SVGElement>('#request').hasAttribute('hidden')).toBe(false);
    expect(listeners.scroll!.options).toEqual({ passive: true });
  });

  it('lays out again when the page, the window or the font changes', async () => {
    await startAndMeasure();
    for (const change of [() => resized(), () => listeners.resize!.listener()]) {
      find<SVGElement>('#route').style.height = '';
      change();
      change();
      expect(lineHeight()).toBe('');
      expect(frames.size).toBe(1);
      frames.forEach((frame) => frame());
      frames.clear();
      expect(lineHeight()).toBe('5000px');
    }
    measure('h2 span', { width: 500 });
    measure('h2', { width: 1000 });
    fontsReady();
    expect(find('h2 span').style.fontSize).toBe('199px');
  });

  it('listens for a change in the motion setting', async () => {
    await startAndMeasure();
    const motion = queries.find(({ query }) => query === '(prefers-reduced-motion: reduce)')!;
    scrollPage(2000);
    motion.listeners[0]!();
    expect(find<SVGElement>('#request').hasAttribute('hidden')).toBe(false);
  });
});

describe('when the animation fails to start', () => {
  it('shows the light version, and its switch tries again', async () => {
    startHero.mockImplementationOnce(() => {
      find('.caption').style.opacity = '0';
      throw new Error('The file did not arrive');
    });
    await start();
    expect(document.documentElement.classList.contains('lite')).toBe(true);
    expect(find('.caption').hasAttribute('style')).toBe(false);
    expect(localStorage.getItem('light-version')).toBeNull();

    // Asking for the full version again loads the page afresh.
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    switches()[0]!.click();
    await vi.dynamicImportSettled();
    expect(reload).toHaveBeenCalledOnce();
    expect(localStorage.getItem('light-version')).toBe('off');
    expect(startHero).toHaveBeenCalledOnce();
  });

  it('does not reload when the visitor goes back to the light version', async () => {
    startHero.mockImplementationOnce(() => {
      throw new Error('The file did not arrive');
    });
    await start();
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    document.documentElement.classList.remove('lite');
    switches()[0]!.click();
    expect(document.documentElement.classList.contains('lite')).toBe(true);
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('very small screens', () => {
  const small = () => queries.find(({ query }) => query === SMALL_SCREEN)!;

  it('change to the light version when the window shrinks, without saving it', async () => {
    await start();
    small().matches = true;
    small().listeners[0]!();
    expect(document.documentElement.classList.contains('lite')).toBe(true);
    expect(localStorage.getItem('light-version')).toBeNull();
    expect(find('.caption').hasAttribute('style')).toBe(false);
  });

  it('leave the page alone when the window grows again', async () => {
    await start({ light: true });
    small().listeners[0]!();
    expect(document.documentElement.classList.contains('lite')).toBe(true);
    expect(startHero).not.toHaveBeenCalled();
  });

  it('keep the full version when the query changes but does not match', async () => {
    await start();
    small().listeners[0]!();
    expect(document.documentElement.classList.contains('lite')).toBe(false);
  });
});

describe('printing', () => {
  const light = () => document.documentElement.classList.contains('lite');

  it('uses the light version, then returns to the full one', async () => {
    await start();
    find('.caption').style.opacity = '0';
    listeners.beforeprint!.listener();
    expect(light()).toBe(true);
    expect(find('.caption').hasAttribute('style')).toBe(false);
    listeners.afterprint!.listener();
    expect(light()).toBe(false);
    expect(localStorage.getItem('light-version')).toBeNull();
    listeners.afterprint!.listener();
    expect(light()).toBe(false);
  });

  it('leaves the light version as it is', async () => {
    await start({ light: true });
    listeners.beforeprint!.listener();
    listeners.afterprint!.listener();
    expect(light()).toBe(true);
    expect(startHero).not.toHaveBeenCalled();
  });

  it('does not switch to the full version after a print that began in the light one', async () => {
    await start();
    listeners.beforeprint!.listener();
    listeners.afterprint!.listener();
    switches()[0]!.click();
    listeners.beforeprint!.listener();
    listeners.afterprint!.listener();
    expect(light()).toBe(true);
  });
});

describe('a slow first load', () => {
  const light = () => document.documentElement.classList.contains('lite');
  const startAfter = async (milliseconds: number) => {
    vi.spyOn(performance, 'now').mockReturnValue(milliseconds);
    await start();
  };

  it('gets the light version, without saving it', async () => {
    await startAfter(6001);
    expect(light()).toBe(true);
    expect(startHero).not.toHaveBeenCalled();
    expect(portrait()).toBe('small.webp');
    expect(localStorage.getItem('light-version')).toBeNull();
  });

  it('gets the full version when it is just in time', async () => {
    await startAfter(6000);
    expect(light()).toBe(false);
    expect(startHero).toHaveBeenCalledOnce();
  });

  it('gets the full version when the visitor chose it', async () => {
    localStorage.setItem('light-version', 'off');
    await startAfter(60_000);
    expect(light()).toBe(false);
  });

  it('gets the light version when storage is blocked', async () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); } });
    await startAfter(6001);
    expect(light()).toBe(true);
  });
});

describe('the light version', () => {
  it('keeps the small photo and never loads the scene', async () => {
    await start({ light: true });
    expect(portrait()).toBe('small.webp');
    expect(startHero).not.toHaveBeenCalled();
  });

  it('can be switched on and off, and is remembered', async () => {
    await start();
    const caption = find('.caption');
    caption.style.opacity = '0';
    caption.classList.add('gone');
    switches()[0]!.click();
    expect(document.documentElement.classList.contains('lite')).toBe(true);
    expect(localStorage.getItem('light-version')).toBe('on');
    expect(caption.hasAttribute('style')).toBe(false);
    expect(caption.classList.contains('gone')).toBe(false);
    expect(switches()[0]!.scrollIntoView).toHaveBeenCalledWith({ block: 'center' });

    switches()[1]!.click();
    await vi.dynamicImportSettled();
    expect(localStorage.getItem('light-version')).toBe('off');
    expect(startHero).toHaveBeenCalledOnce();
  });

  it('lays the page out again after every switch', async () => {
    await startAndMeasure();
    for (const _ of ['light', 'full']) {
      find<SVGElement>('#route').style.height = '';
      switches()[0]!.click();
      expect(lineHeight()).toBe('5000px');
    }
  });

  it('starts the scene when a visitor leaves the light version', async () => {
    await start({ light: true });
    switches()[1]!.click();
    await vi.dynamicImportSettled();
    expect(startHero).toHaveBeenCalledOnce();
    expect(portrait()).toBe('large.webp');
  });

  it('still switches when storage is blocked', async () => {
    await start();
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('blocked'); } });
    switches()[0]!.click();
    expect(document.documentElement.classList.contains('lite')).toBe(true);
  });
});
