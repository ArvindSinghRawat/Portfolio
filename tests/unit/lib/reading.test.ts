import { describe, expect, it } from 'vitest';
import { createReading, inView, readMs, type Place } from '../../../src/lib/analytics/reading';

const VIEW = 800;
const SHOWN: Place = { top: 100, bottom: 700 };
const AWAY: Place = { top: 900, bottom: 1500 };

describe('time needed to read', () => {
  it('is half of an ordinary reading time, and never under three seconds', () => {
    expect(readMs(240)).toBe(30_000);
    expect(readMs(24)).toBe(3000);
    expect(readMs(0)).toBe(3000);
  });
});

describe('being in view', () => {
  it.each<[string, Place, boolean]>([
    ['all of a short section', SHOWN, true],
    ['half of a short section', { top: 500, bottom: 1100 }, true],
    ['less than half of a short section', { top: 501, bottom: 1101 }, false],
    ['a long section that fills half of the window', { top: 400, bottom: 5000 }, true],
    ['a long section that fills less', { top: 401, bottom: 5000 }, false],
    ['the end of a long section', { top: -5000, bottom: 400 }, true],
    ['less than that of its end', { top: -5000, bottom: 399 }, false],
    ['a section below the window', AWAY, false],
    ['a section with no height', { top: 100, bottom: 100 }, false],
  ])('%s', (_name, place, expected) => {
    expect(inView(place, VIEW)).toBe(expected);
  });
});

describe('seen and read', () => {
  const view = { name: 'section_view', section: 'a' };
  const read = { name: 'section_read', section: 'a' };

  it('reports each once, after one second and after the reading time', () => {
    const reading = createReading([{ name: 'a', words: 32 }]);
    const events = Array.from({ length: 10 }, () => reading.advance([SHOWN], VIEW, 500));
    expect(events).toEqual([[], [view], [], [], [], [], [], [read], [], []]);
  });

  it('does not count a section that is scrolled past', () => {
    const reading = createReading([{ name: 'a', words: 0 }]);
    for (let i = 0; i < 10; i++) {
      expect(reading.advance([SHOWN], VIEW, 999)).toEqual([]);
      expect(reading.advance([AWAY], VIEW, 999)).toEqual([]);
    }
  });

  it('adds up reading time over several looks', () => {
    const reading = createReading([{ name: 'a', words: 0 }]);
    expect(reading.advance([SHOWN], VIEW, 2000)).toEqual([view]);
    reading.advance([AWAY], VIEW, 60_000);
    expect(reading.advance([SHOWN], VIEW, 999)).toEqual([]);
    expect(reading.advance([SHOWN], VIEW, 1)).toEqual([read]);
  });

  it('does not count a section as read until its end was near', () => {
    const reading = createReading([{ name: 'a', words: 0 }]);
    expect(reading.advance([{ top: 0, bottom: 1001 }], VIEW, 60_000)).toEqual([view]);
    expect(reading.advance([{ top: -1, bottom: 1000 }], VIEW, 1)).toEqual([read]);
  });

  it('remembers that the end was reached', () => {
    const reading = createReading([{ name: 'a', words: 0 }]);
    reading.advance([SHOWN], VIEW, 1000);
    expect(reading.advance([{ top: 0, bottom: 5000 }], VIEW, 2000)).toEqual([read]);
  });

  it('follows sections separately, and finishes when all are read', () => {
    const reading = createReading([{ name: 'a', words: 0 }, { name: 'b', words: 0 }]);
    expect(reading.advance([SHOWN, AWAY], VIEW, 3000)).toEqual([view, read]);
    expect(reading.finished()).toBe(false);
    expect(reading.advance([AWAY, SHOWN], VIEW, 3000).map(({ section }) => section)).toEqual(['b', 'b']);
    expect(reading.finished()).toBe(true);
  });
});
