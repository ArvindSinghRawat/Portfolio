/** Isometric projection and the small maths helpers that every drawing shares. */

export type Point = readonly [x: number, y: number];
export type Line = readonly [from: Point, to: Point];

/** cos(30°): how far one unit along x or y moves sideways on the page. */
export const COS30 = 0.866;

export const mix = (from: number, to: number, t: number): number => from + (to - from) * t;

export const clamp = (value: number, min = 0, max = 1): number =>
  Math.min(max, Math.max(min, value));

/** Smoothstep: starts and ends gently. */
export const ease = (t: number): number => t * t * (3 - 2 * t);

/** Project a point on the ground (x, y) at height z onto the page. */
export const project = (x: number, y: number, z = 0): Point => [(x - y) * COS30, (x + y) / 2 - z];

const pair = (point: Point): string => point.map((v) => Number(v.toFixed(3))).join(' ');

export const polygon = (points: readonly Point[], fill: string, opacity?: number): string => {
  const fade = opacity === undefined ? '' : ` opacity="${Number(opacity.toFixed(3))}"`;
  return `<path d="M${points.map(pair).join('L')}Z" fill="${fill}"${fade}/>`;
};

/** Path data for many separate straight lines. */
export const segments = (lines: readonly Line[]): string =>
  lines.map(([from, to]) => `M${pair(from)}L${pair(to)}`).join('');

/** A rectangle lying flat on the ground. */
export const tile = (
  x: number,
  y: number,
  width: number,
  depth: number,
  fill: string,
  opacity?: number,
): string =>
  polygon(
    [project(x, y), project(x + width, y), project(x + width, y + depth), project(x, y + depth)],
    fill,
    opacity,
  );
