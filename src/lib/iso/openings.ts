/** Window patterns that tell the buildings apart. */
import type { Opening } from './shapes';

const range = (count: number): number[] => Array.from({ length: count }, (_, i) => i);

export const OPENINGS = {
  orders: range(4).map((i): Opening => [0.1 + i * 0.21, 0.24 + i * 0.21, 0.28, 0.74]),
  payments: range(6).flatMap((i): Opening[] => [
    [0.09 + i * 0.14, 0.17 + i * 0.14, 0.2, 0.42],
    [0.09 + i * 0.14, 0.17 + i * 0.14, 0.58, 0.8],
  ]),
  search: [[0.1, 0.9, 0.4, 0.62]] as Opening[],
  reports: [0.3, 0.55, 0.42, 0.78, 0.62].map(
    (height, i): Opening => [0.12 + i * 0.16, 0.22 + i * 0.16, 0.18, height],
  ),
  gateway: [
    [0.12, 0.42, 0, 0.72],
    [0.58, 0.88, 0, 0.72],
  ] as Opening[],
  monolith: range(3).flatMap((i) =>
    range(3).map((j): Opening => [0.12 + i * 0.28, 0.32 + i * 0.28, 0.12 + j * 0.28, 0.32 + j * 0.28]),
  ),
  home: [
    [0.12, 0.42, 0, 0.7],
    [0.56, 0.88, 0.3, 0.75],
  ] as Opening[],
};
