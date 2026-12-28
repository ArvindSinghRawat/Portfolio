/** A small stand-in for the home page, with measurements that a real browser would give. */
import { vi } from 'vitest';

export type Rect = { left?: number; top?: number; width?: number; height?: number };

export function measure(selector: string, { left = 0, top = 0, width = 0, height = 0 }: Rect): void {
  for (const element of document.querySelectorAll<HTMLElement>(selector)) {
    element.getBoundingClientRect = () => new DOMRect(left, top, width, height);
    for (const [name, value] of Object.entries({
      clientWidth: width, clientHeight: height, offsetHeight: height,
    })) {
      Object.defineProperty(element, name, { value, configurable: true });
    }
  }
}

export function setScreen(width: number, height: number, wide: boolean, calm = false) {
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
  const lists: { query: string; matches: boolean; listeners: (() => void)[] }[] = [];
  vi.stubGlobal('matchMedia', (query: string) => {
    const list = {
      query,
      matches: query === '(prefers-reduced-motion: reduce)' ? calm : query.includes('821px') && wide,
      listeners: [] as (() => void)[],
      addEventListener: (type: string, listener: () => void) => type === 'change' && list.listeners.push(listener),
    };
    lists.push(list);
    return list;
  });
  return lists;
}

export function buildPage({ light = false } = {}): void {
  document.documentElement.className = light ? 'lite' : '';
  document.body.innerHTML = `
    <div id="page">
      <section id="story">
        <svg id="scene"></svg>
        <div class="caption opening"><h1 class="fit"><span>Ada</span><span>Lovelace</span></h1><button class="version-switch"></button></div>
        <div class="caption"></div><div class="caption"></div><div class="caption"></div><div class="caption"></div>
        <div id="story-progress"></div>
      </section>
      <section id="one" class="band" data-tone="light"><h2 class="fit"><span>Work</span></h2></section>
      <section id="two" class="band" data-tone="blue"><img id="portrait" src="small.webp" data-full="large.webp"></section>
      <section id="three" class="band" data-tone="light"><svg id="arrival"></svg><button class="version-switch"></button></section>
      <svg id="route"></svg><svg id="request" hidden></svg>
    </div>`;
  scrollPage(0);
}

/** The page is 1000 wide. The story is 2000 tall, and the sections after it are 1000 tall each. */
export function scrollPage(scrolled: number): void {
  measure('#page', { top: -scrolled, width: 1000, height: 5000 });
  measure('#story', { top: -scrolled, width: 1000, height: 2000 });
  measure('#scene', { width: 1000, height: 800 });
  measure('#one', { top: 2000 - scrolled, width: 1000, height: 1000 });
  measure('#two', { top: 3000 - scrolled, width: 1000, height: 1000 });
  measure('#three', { top: 4000 - scrolled, width: 1000, height: 1000 });
  measure('#arrival', { left: 700, top: 4500 - scrolled, width: 200, height: 100 });
  measure('.opening', { height: 300 });
  measure('h1', { width: 900, height: 120 });
}
