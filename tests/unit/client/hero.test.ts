// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { find } from '../../../src/client/dom';
import { startHero } from '../../../src/client/hero';
import { renderScene } from '../../../src/lib/story/scene';
import { buildPage, measure, scrollPage, setScreen } from './page';

let frame: (time: number) => void;
let seen: (visible: boolean) => void;
let observed: Element | undefined;
const scene = () => find<SVGElement>('#scene');
const captions = () => [...document.querySelectorAll<HTMLElement>('.caption')];

/** What the scene should hold, after the browser has parsed it. */
function drawing(options: Partial<Parameters<typeof renderScene>[0]>): string {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.innerHTML = renderScene({ stage: 0, seconds: 0, width: 1000, height: 800, wide: true, reserve: 120 + 36 + 18, ...options });
  return svg.innerHTML;
}

beforeEach(() => {
  buildPage();
  setScreen(1000, 800, true);
  vi.stubGlobal('requestAnimationFrame', (next: (time: number) => void) => ((frame = next), 1));
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      seen = (visible) => callback([{ isIntersecting: !visible }, { isIntersecting: visible }]);
    }
    observe(element: Element) {
      observed = element;
    }
  });
});

describe('the opening scene', () => {
  it('draws the whole monolith first', () => {
    startHero({ matches: false });
    expect(observed).toBe(find('#story'));
    expect(scene().innerHTML).toBe('');
    frame(1000);
    expect(scene().innerHTML).toBe(drawing({}));
    expect(captions().map((c) => c.style.opacity)).toEqual(['1', '0', '0', '0', '0']);
    expect(find('#story-progress').style.transform).toBe('scaleX(0)');
  });

  it('leaves room for the caption below the drawing on phones', () => {
    setScreen(390, 800, false);
    startHero({ matches: false });
    frame(1000);
    expect(scene().innerHTML).toBe(drawing({ wide: false, reserve: 300 + 28 + 6 }));
  });

  it('follows the scroll', () => {
    startHero({ matches: false });
    frame(1000);
    scrollPage(1200);
    frame(1100);
    expect(scene().innerHTML).toBe(drawing({ stage: 4, seconds: 0.1 }));
    expect(find('#story-progress').style.transform).toBe('scaleX(1)');
    expect(captions().map((c) => c.style.opacity)).toEqual(['0', '0', '0', '0', '1']);
    expect(captions()[4]!.style.transform).toBe('translateY(0.0px)');
    expect(captions()[3]!.style.transform).toBe('translateY(-46.0px)');
  });

  it('takes the faded button out of the tab order', () => {
    startHero({ matches: false });
    frame(1000);
    expect(captions()[0]!.classList.contains('gone')).toBe(false);
    scrollPage(1200);
    frame(1100);
    expect(captions()[0]!.classList.contains('gone')).toBe(true);
  });

  it('stops drawing once nothing changes', () => {
    startHero({ matches: false });
    for (let time = 0; time <= 4100; time += 100) frame(time);
    scene().innerHTML = 'untouched';
    frame(4200);
    frame(9000);
    expect(scene().textContent).toBe('untouched');
  });

  it('steps between still drawings with reduced motion', () => {
    startHero({ matches: true });
    frame(1000);
    expect(scene().innerHTML).toBe(drawing({ seconds: 0.3 }));
    expect(captions()[1]!.style.transform).toBe('');
    scene().innerHTML = 'untouched';
    frame(1016);
    expect(scene().textContent).toBe('untouched');
    scrollPage(1200 * (0.6 / 4.35));
    frame(1032);
    expect(scene().innerHTML).toBe(drawing({ stage: 1, seconds: 0.3 }));
  });

  it('steps between still drawings on a slow device', () => {
    startHero({ matches: false });
    for (let i = 0; i <= 46; i++) frame(i * 100);
    expect(scene().innerHTML).toBe(drawing({ seconds: 0.3 }));
  });

  it('draws again after a visit to the light version, even if nothing else changed', () => {
    startHero({ matches: true });
    frame(1000);
    document.documentElement.classList.add('lite');
    frame(1016);
    for (const caption of captions()) caption.removeAttribute('style');
    document.documentElement.classList.remove('lite');
    frame(1032);
    expect(captions().map((c) => c.style.opacity)).toEqual(['1', '0', '0', '0', '0']);
  });

  it('rests while it is off the screen, hidden or replaced by the light version', () => {
    startHero({ matches: false });
    seen(false);
    frame(1000);
    expect(scene().innerHTML).toBe('');
    seen(true);
    document.documentElement.classList.add('lite');
    frame(1100);
    expect(scene().innerHTML).toBe('');
    document.documentElement.classList.remove('lite');
    measure('#scene', { width: 1000, height: 0 });
    frame(1200);
    expect(scene().innerHTML).toBe('');
    measure('#scene', { width: 1000, height: 800 });
    frame(1300);
    expect(scene().innerHTML).not.toBe('');
  });
});
