import { describe, expect, it } from 'vitest';
import {
  gutter, planRoute, readerPosition, requestAt, routeMarkup, toneAt, type PageMetrics,
} from '../../../src/lib/route/route';

const page: PageMetrics = {
  width: 1000, height: 4000, viewHeight: 800, wide: true, storyBottom: 1000,
  bands: [
    { top: 1000, bottom: 1500, tone: 'light' },
    { top: 1500, bottom: 2500, tone: 'dark' },
    { top: 2500, bottom: 3000, tone: 'blue' },
    { top: 3000, bottom: 4000, tone: 'light' },
  ],
  arrival: [900, 3900],
};
const route = planRoute(page);

describe('planning the route', () => {
  it('runs down alternate sides and ends at the arrival building', () => {
    expect(route.path).toBe(
      'M140.0 976.0L140.0 1000.0L25.0 1000.0L25.0 1500.0L975.0 1500.0L975.0 2500.0L25.0 2500.0L25.0 3000.0L975.0 3000.0L975.0 3900.0L900.0 3900.0',
    );
    expect(route.length).toBe(24 + 115 + 500 + 950 + 1000 + 950 + 500 + 950 + 900 + 75);
    expect(route.stops.at(-1)!.travelled).toBe(route.length);
  });

  it('spreads each crossing over some scrolling', () => {
    expect(route.stops.map((stop) => stop.reader)).toEqual([
      976, 890, 1110, 1390, 1610, 2390, 2610, 2890, 3110, 3790, 4010,
    ]);
  });

  it('starts in the margin on a phone', () => {
    const phone = planRoute({ ...page, width: 390, wide: false });
    expect(phone.stops[0]).toMatchObject({ x: 12, y: 504 });
    expect(phone.stops[1]).toMatchObject({ x: 12, y: 1000 });
    expect(phone.path).toContain('L378.0 1500.0');
  });

  it('keeps the line halfway into the page margin', () => {
    expect(gutter(1000, true)).toBe(25);
    expect(gutter(300, true)).toBe(9);
    expect(gutter(1000, false)).toBe(12);
  });
});

describe('following the reader', () => {
  it('waits until the reader reaches the start', () => {
    expect(requestAt(route, 975)).toBeUndefined();
    expect(requestAt({ stops: [], length: 0, path: '' }, 975)).toBeUndefined();
  });

  it('moves with the reader', () => {
    expect(requestAt(route, 1250)).toEqual({ x: 25, y: 1250, travelled: 389 });
    expect(requestAt(route, 1500)).toEqual({ x: 500, y: 1500, travelled: 24 + 115 + 500 + 475 });
    expect(requestAt(route, 976)).toMatchObject({ y: 1000 });
  });

  it('arrives at the end', () => {
    expect(requestAt(route, Infinity)).toMatchObject({ x: 900, y: 3900, travelled: route.length });
    expect(requestAt(route, 4010)).toMatchObject({ x: 900 });
  });

  it('counts the reader as arrived just before the end of the page', () => {
    expect(readerPosition(1000, 800, 4000)).toBe(1440);
    expect(readerPosition(3170, 800, 4000)).toBe(3610);
    expect(readerPosition(3170.5, 800, 4000)).toBe(Infinity);
  });
});

describe('colours', () => {
  it('finds the background under a point', () => {
    expect(toneAt(page.bands, 1500)).toBe('dark');
    expect(toneAt(page.bands, 1499)).toBe('light');
    expect(toneAt(page.bands, 2500)).toBe('blue');
    expect(toneAt(page.bands, 10)).toBe('light');
  });

  it('draws one clipped copy of the line for each background', () => {
    expect(routeMarkup({ ...route, path: 'M0 0' }, page)).toMatchInlineSnapshot(`"<clipPath id="route-light"><rect y="0" width="1000" height="1000"/><rect y="1000" width="1000" height="500"/><rect y="3000" width="1000" height="1000"/></clipPath><g clip-path="url(#route-light)" stroke="#2b45ff"><path d="M0 0" stroke-opacity=".35" stroke-dasharray="2 9"/><path data-travelled d="M0 0"/></g><clipPath id="route-dark"><rect y="1500" width="1000" height="1000"/></clipPath><g clip-path="url(#route-dark)" stroke="#8d9dff"><path d="M0 0" stroke-opacity=".35" stroke-dasharray="2 9"/><path data-travelled d="M0 0"/></g><clipPath id="route-blue"><rect y="2500" width="1000" height="500"/></clipPath><g clip-path="url(#route-blue)" stroke="#fff"><path d="M0 0" stroke-opacity=".35" stroke-dasharray="2 9"/><path data-travelled d="M0 0"/></g>"`);
  });
});
