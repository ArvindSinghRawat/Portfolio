import { describe, expect, it } from 'vitest';
import { clamp, ease, mix, polygon, project, segments, tile } from '../../../src/lib/iso/geometry';

describe('geometry', () => {
  it('mixes two numbers', () => {
    expect(mix(10, 20, 0)).toBe(10);
    expect(mix(10, 20, 0.25)).toBe(12.5);
    expect(mix(10, 20, 1)).toBe(20);
  });

  it('keeps a number inside its limits', () => {
    expect([-1, 0.4, 7].map((v) => clamp(v))).toEqual([0, 0.4, 1]);
    expect([1, 3, 9].map((v) => clamp(v, 2, 5))).toEqual([2, 3, 5]);
  });

  it('eases gently at both ends', () => {
    expect([0, 0.25, 0.5, 1].map(ease)).toEqual([0, 0.15625, 0.5, 1]);
  });

  it('projects x to the right, y to the left and z upwards', () => {
    expect(project(0, 0)).toEqual([0, 0]);
    expect(project(2, 0)).toEqual([1.732, 1]);
    expect(project(0, 2)).toEqual([-1.732, 1]);
    expect(project(1, 3, 5)).toEqual([-1.732, -3]);
  });

  it('writes shapes as SVG', () => {
    expect(polygon([[0, 0], [1.23456, 2]], 'red')).toBe('<path d="M0 0L1.235 2Z" fill="red"/>');
    expect(polygon([[0, 0]], 'red', 0.12345)).toBe('<path d="M0 0Z" fill="red" opacity="0.123"/>');
    expect(segments([[[0, 1], [2, 3]], [[4, 5], [6, 7]]])).toBe('M0 1L2 3M4 5L6 7');
  });

  it('draws a tile on the ground', () => {
    expect(tile(1, 2, 3, 4, 'red', 0.5)).toBe('<path d="M-0.866 1.5L1.732 3L-1.732 5L-4.33 3.5Z" fill="red" opacity="0.5"/>');
  });
});
