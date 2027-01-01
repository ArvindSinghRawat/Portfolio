/** The still drawings, rendered to SVG when the site is built. */
import { project } from './geometry';
import { OPENINGS } from './openings';
import { FINISH, SHADOW, type Finish } from './palette';
import { drawBox, drawShapes, type Box, type Shape } from './shapes';

export interface Artwork {
  readonly viewBox: string;
  readonly body: string;
}

const cube = (x: number, y: number, z: number, finish: Finish, size: number, extra: Partial<Box> = {}): Box => ({
  kind: 'box',
  x,
  y,
  z,
  width: size,
  height: size,
  finish,
  ...extra,
});

/** Outer edges on the page of a set of shapes, with padding. */
export function frame(shapes: readonly Shape[], padding: number): string {
  const points = shapes.flatMap((shape) => {
    const [x0, x1, y0, y1] =
      shape.kind === 'silo'
        ? [shape.x - shape.radius, shape.x + shape.radius, shape.y - shape.radius, shape.y + shape.radius]
        : [shape.x, shape.x + shape.width, shape.y, shape.y + (shape.depth ?? shape.width)];
    const z = shape.z ?? 0;
    return [z, z + shape.height].flatMap((h) => [
      project(x0, y0, h),
      project(x1, y0, h),
      project(x0, y1, h),
      project(x1, y1, h),
    ]);
  });
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const left = Math.min(...xs) - padding;
  const top = Math.min(...ys) - padding;
  return [left, top, Math.max(...xs) + padding - left, Math.max(...ys) + padding - top]
    .map((v) => Number(v.toFixed(2)))
    .join(' ');
}

const compose = (shapes: readonly Shape[], shadow: string, padding = 1): Artwork => ({
  viewBox: frame(shapes, padding),
  body: drawShapes(shapes, shadow),
});

/** Requests moving along a belt into a building beside two data stores. */
const monolith = (): Artwork =>
  compose(
    [
      { kind: 'box', x: 0, y: 0, width: 4, height: 4.4, finish: FINISH.clay, openings: OPENINGS.monolith },
      { kind: 'box', x: 0.9, y: 4.4, width: 2.2, depth: 8.6, height: 0.6, finish: FINISH.belt, order: 4.3 },
      ...[4.4, 6.1, 7.8, 9.5, 11.2].map((y) => cube(1.45, y, 0.6, FINISH.packet, 1.1)),
      { kind: 'silo', x: 7, y: 2, radius: 1.5, height: 3.2, finish: FINISH.clay },
      { kind: 'silo', x: 7, y: 7, radius: 1.5, height: 2, finish: FINISH.clay },
    ],
    SHADOW.onPink,
  );

/** A stack of layers with a shared layer being lowered on top. */
const platform = (): Artwork =>
  compose(
    [
      ...[0, 1, 2, 3, 4].map((i): Box => ({ kind: 'box', x: 0, y: 0, z: i * 0.95, width: 6, height: 0.62 })),
      { kind: 'box', x: 0, y: 0, z: 6.6, width: 6, height: 0.62, finish: FINISH.shared },
      ...[
        [0.4, 1.4],
        [3.4, 0.4],
        [4.4, 4.4],
        [1.4, 4.4],
      ].map(([x, y]) => cube(x!, y!, 7.22, FINISH.paperPacket, 0.8, { order: 20 + x! + y!, shadow: false })),
    ],
    SHADOW.onCobalt,
  );

/** Columns of different heights with one slow column marked in blue. */
const latency = (): Artwork =>
  compose(
    [1.2, 2, 1.5, 6.2, 2.4, 1.7].map((height, i): Box => {
      const slow = i === 3;
      return {
        kind: 'box',
        x: 0,
        y: (5 - i) * 2,
        width: 3,
        depth: 1.5,
        height,
        finish: slow ? FINISH.packet : FINISH.clay,
        openings: slow ? [] : [[0.2, 0.8, 0.2, 0.3 + 0.4 * (i % 2)]],
      };
    }),
    SHADOW.onInk,
  );

/** Events waiting on a belt in front of a service that is down. */
const queue = (packets: Finish, shadow: string) => (): Artwork =>
  compose(
    [
      {
        kind: 'box', x: 0, y: 0, width: 3.6, height: 1.5,
        finish: FINISH.failed, roof: true, openings: OPENINGS.reports,
      },
      { kind: 'box', x: 1.2, y: 3.6, width: 1.2, depth: 8.4, height: 0.3, finish: FINISH.queue, order: 3.7 },
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => cube(1.45, 3.75 + i * 1.02, 0.3, packets, 0.7)),
    ],
    shadow,
    1.4,
  );

/** Requests leaving for a building that is down, and one that comes back past a data store. */
const timeout = (): Artwork =>
  compose(
    [
      { kind: 'box', x: 0, y: 0, width: 5, depth: 3.6, height: 2.6, finish: FINISH.failed, roof: true, openings: OPENINGS.reports },
      { kind: 'box', x: 0.4, y: 3.6, width: 1.5, depth: 9.4, height: 0.4, finish: FINISH.queue, order: 4 },
      ...[4.2, 6, 7.8, 9.6, 11.4].map((y) => cube(0.7, y, 0.4, FINISH.packet, 0.9)),
      { kind: 'box', x: 3.1, y: 3.6, width: 1.5, depth: 9.4, height: 0.4, finish: FINISH.queue, order: 6.5 },
      cube(3.4, 9.6, 0.4, FINISH.shared, 0.9, { order: 14 }),
      { kind: 'silo', x: 8, y: 6.5, radius: 1.5, height: 2.6, finish: FINISH.clay },
    ],
    SHADOW.onPink,
  );

/** The building where the travelling request arrives. */
const arrival = (): Artwork =>
  compose(
    [
      {
        kind: 'box', x: 0, y: 0, width: 4.6, depth: 3.4, height: 2.2,
        label: '200 OK', roof: true, openings: OPENINGS.home,
      },
    ],
    SHADOW.onVermilion,
    0.4,
  );

const ARTWORK = {
  monolith,
  platform,
  latency,
  timeout,
  queue: queue(FINISH.paperPacket, SHADOW.onCobalt),
  queueOnVermilion: queue(FINISH.packet, SHADOW.onVermilion),
  arrival,
};

export type ArtworkName = keyof typeof ARTWORK;
export const ARTWORK_NAMES = Object.keys(ARTWORK) as [ArtworkName, ...ArtworkName[]];

export const artwork = (name: ArtworkName): Artwork => ARTWORK[name]();

/** One request, centred on the origin so that it can be moved around. */
export const packet = (finish: Finish): string =>
  drawBox({ kind: 'box', x: -0.5, y: -0.5, z: -0.5, width: 1, height: 1, finish });
