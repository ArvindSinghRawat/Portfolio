// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { WIDE } from '../../../src/client/dom';
import { fitHeadings } from '../../../src/client/fit-headings';
import { buildPage, measure, setScreen } from './page';

const sizes = (selector: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)].map((element) => element.style.fontSize);

beforeEach(() => {
  buildPage();
  measure('.fit', { width: 900 });
  measure('h1 span:first-child', { left: 50, width: 300 });
  measure('h1 span:last-child', { left: 360, width: 440 });
  measure('h2 span', { left: 50, width: 450 });
});

describe('giant headings', () => {
  it('puts the name on one line on wide screens', () => {
    setScreen(1000, 1000, true);
    fitHeadings();
    expect(sizes('h1')).toEqual([`${((100 * 900) / 750) * 0.995}px`]);
    expect(sizes('h1 span')).toEqual(['inherit', 'inherit']);
  });

  it('stops the name growing on short screens', () => {
    setScreen(1000, 200, true);
    fitHeadings();
    expect(sizes('h1')).toEqual(['80px']);
  });

  it('sizes each line of the name on phones', () => {
    setScreen(390, 700, false);
    fitHeadings();
    expect(sizes('h1')).toEqual(['100px']);
    expect(sizes('h1 span')).toEqual(['298.5px', '203.522727px']);
  });

  it('sizes other headings line by line on every screen', () => {
    setScreen(1000, 200, true);
    fitHeadings();
    expect(sizes('h2 span')).toEqual(['199px']);
  });

  it('starts from the same trial size every time', () => {
    setScreen(390, 700, false);
    fitHeadings();
    const first = sizes('h1 span');
    setScreen(1000, 1000, true);
    fitHeadings();
    setScreen(390, 700, false);
    fitHeadings();
    expect(sizes('h1 span')).toEqual(first);
    expect(sizes('h1')).toEqual(['100px']);
  });

  it('reads every heading before it changes any, so the page is laid out once', () => {
    setScreen(390, 700, false);
    const spans = [...document.querySelectorAll<HTMLElement>('.fit > span')];
    const seen: string[][] = [];
    for (const span of spans) {
      const { width } = span.getBoundingClientRect();
      span.getBoundingClientRect = () => {
        seen.push(spans.map((line) => line.style.fontSize));
        return new DOMRect(0, 0, width, 0);
      };
    }
    fitHeadings();
    expect(seen).toEqual(spans.map(() => spans.map(() => 'inherit')));
  });

  it('treats sideways phones as wide', () => {
    expect(WIDE).toBe('(min-width: 821px), (min-width: 600px) and (orientation: landscape)');
  });
});
