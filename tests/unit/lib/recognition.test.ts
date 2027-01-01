import { describe, expect, it } from 'vitest';
import { currentRecognition } from '../../../src/lib/content/recognition';

const items = [{ title: 'Certificate', until: '2027-02' }, { title: 'Award', when: '2021, 2022' }];
const award = { title: 'Award', when: '2021, 2022' };
const on = (date: string) => currentRecognition(items, new Date(date));

describe('certifications and awards', () => {
  it('shows a certification until its last month is over', () => {
    expect(on('2026-12-31T00:00:00Z')).toEqual([{ title: 'Certificate', when: 'to Feb 2027' }, award]);
    expect(on('2027-02-28T23:59:59Z')).toEqual([{ title: 'Certificate', when: 'to Feb 2027' }, award]);
  });

  it('hides it from the next day, and keeps awards', () => {
    expect(on('2027-03-01T00:00:00Z')).toEqual([award]);
    expect(on('2030-01-01T00:00:00Z')).toEqual([award]);
  });
});
