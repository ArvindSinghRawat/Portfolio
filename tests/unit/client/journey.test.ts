// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { find, isLight } from '../../../src/client/dom';
import { createJourney, measurePage } from '../../../src/client/journey';
import { planRoute } from '../../../src/lib/route/route';
import { buildPage, scrollPage, setScreen } from './page';

const request = () => find<SVGElement>('#request');
const dashes = () => [...document.querySelectorAll('[data-travelled]')].map((path) => path.getAttribute('stroke-dasharray'));

beforeEach(() => {
  buildPage();
  setScreen(1000, 800, true);
});

describe('finding elements', () => {
  it('names what is missing', () => {
    expect(() => find('#nothing')).toThrow('The page has no #nothing');
    expect(find('#page').id).toBe('page');
  });
});

describe('measuring the page', () => {
  it('gives positions from the top of the page, however far it is scrolled', () => {
    const top = measurePage();
    expect(top).toEqual({
      width: 1000, height: 5000, viewHeight: 800, wide: true, storyBottom: 2000,
      bands: [
        { top: 2000, bottom: 3000, tone: 'light' },
        { top: 3000, bottom: 4000, tone: 'blue' },
        { top: 4000, bottom: 5000, tone: 'light' },
      ],
      arrival: [880, 4582],
    });
    scrollPage(700);
    expect(measurePage()).toEqual(top);
  });
});

describe('the journey', () => {
  it('does nothing before it is planned', () => {
    createJourney({ matches: false }).follow();
    expect(request().hasAttribute('hidden')).toBe(true);
    expect(request().style.transform).toBe('');
  });

  it('draws the line for the whole page, and hides the request at the start', () => {
    createJourney({ matches: false }).plan();
    const line = find<SVGElement>('#route');
    expect(line.style.height).toBe('5000px');
    expect(line.innerHTML).toContain(planRoute(measurePage()).path);
    expect(request().hasAttribute('hidden')).toBe(true);
    expect(dashes()).toEqual(Array(3).fill(`0.0 ${(planRoute(measurePage()).length + 10).toFixed(1)}`));
  });

  it('moves the request with the reader and matches its background', () => {
    const journey = createJourney({ matches: false });
    journey.plan();
    scrollPage(2000);
    journey.follow();
    expect(request().hasAttribute('hidden')).toBe(false);
    expect(request().style.transform).toBe('translate(25.0px, 2423.1px)');
    expect(request().dataset.tone).toBe('light');
    scrollPage(3000);
    journey.follow();
    expect(request().style.transform).toBe('translate(975.0px, 3423.1px)');
    expect(request().dataset.tone).toBe('blue');
    expect(dashes()[0]).toMatch(/^2512\.1 /);
  });

  it.each([
    ['reduced motion', true, false],
    ['the light version', false, true],
  ])('shows the finished line and no request with %s', (_name, calm, light) => {
    document.documentElement.classList.toggle('lite', light);
    expect(isLight()).toBe(light);
    createJourney({ matches: calm }).plan();
    const { length } = planRoute(measurePage());
    expect(dashes()[0]).toBe(`${length.toFixed(1)} ${(length + 10).toFixed(1)}`);
    expect(request().hasAttribute('hidden')).toBe(true);
  });
});
