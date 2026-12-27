/** The opening scene: a monolith that separates into five connected services. */
import { clamp, ease, mix, project, segments, tile, type Line } from '../iso/geometry';
import { OPENINGS } from '../iso/openings';
import { FINISH, INK, PINK, SHADOW } from '../iso/palette';
import { drawShapes, type Shape } from '../iso/shapes';

export interface SceneFrame {
  /** 0 whole, 1 seams, 2 separated, 3 connected, 4 one service down. */
  readonly stage: number;
  readonly seconds: number;
  readonly width: number;
  readonly height: number;
  /** Captions sit beside the drawing instead of below it. */
  readonly wide: boolean;
  /** Height in pixels that the opening caption needs, so that the drawing stays clear of it. */
  readonly reserve?: number;
}

const PLOT = 3.6;
const FLOOR = 1.5;
const START_Y = 5.6;
const GROUND = '#ff7657';

const SERVICES = [
  { name: 'orders', x: 0, y: 5.6 },
  { name: 'payments', x: 0, y: 0 },
  { name: 'search', x: -5.6, y: 5.6 },
  { name: 'reports', x: 6.8, y: 5.6 },
  { name: 'gateway', x: 0, y: 11.2 },
] as const;

/** Centre x, centre y, width and height of the view at each stage. */
const CAMERA: readonly (readonly [number, number, number, number])[] = [
  [-4.85, 0.7, 10, 12.6],
  [-4.85, -1.6, 10, 18],
  [-3.7, 4.1, 19, 15.5],
  [-3.7, 4.1, 19, 15.5],
  [-3.7, 4.1, 19, 15.5],
];

type Strip = readonly [x: number, y: number, width: number, depth: number];
const ROADS: readonly Strip[] = [[1.3, 9.2, 1, 2], [1.3, 3.6, 1, 2], [-2, 6.9, 2, 1], [3.6, 6.6, 3.2, 1.6]];
const STORE_LINKS: readonly Strip[] = [[3.6, 1.4, 1.5, 0.8], [-4.2, 3.6, 0.8, 2], [3.6, 12.6, 1.5, 0.8]];
const STORES: readonly (readonly [number, number])[] = [[6.1, 1.8], [-3.8, 2.6], [6.1, 13]];

const DRAFTING_GRID = segments(
  Array.from({ length: 33 }, (_, i) => i * 2.4 - 36).flatMap((k): Line[] => [
    [project(k, -36), project(k, 42)],
    [project(-36, k), project(42, k)],
  ]),
);
const CORNER_LINES = segments(
  [[0, 9.2], [3.6, 9.2], [3.6, 5.6]].map(([x, y]): Line => [project(x!, y!), project(x!, y!, 30)]),
);

const hairline = (path: string, opacity: number, dashes = ''): string =>
  `<path d="${path}" fill="none" stroke="${INK}" stroke-opacity="${Number(opacity.toFixed(3))}"${dashes} vector-effect="non-scaling-stroke"/>`;

function camera(stage: number): [number, number, number, number] {
  const from = Math.min(CAMERA.length - 2, Math.floor(stage));
  const t = stage - from;
  const [x, y, w, h] = CAMERA[from]!.map((v, i) => mix(v, CAMERA[from + 1]![i]!, t)) as [number, number, number, number];
  // Pull back while the floors swing out, so that none leaves the picture.
  const swing = from === 1 ? Math.sin(t * Math.PI) : 0;
  return [x, y - swing * 1.6, w, h + swing * 5];
}

/** Where the drawing sits in the frame, and how large it is. */
export function placeScene({ stage, width, height, wide, reserve }: SceneFrame): { x: number; y: number; scale: number } {
  const lift = clamp(stage);
  const land = clamp(stage - 1);
  const [cx, cy, cw, ch] = camera(stage);
  const settled = height * (wide ? 0.94 : 0.6);
  const opening = reserve === undefined ? settled : height - reserve;
  const roomX = wide ? width * mix(0.62, 0.65, land) : width;
  const roomY = mix(opening, settled, lift) - 60;
  const scale = Math.min(roomX / cw, roomY / ch);
  const middle = wide ? width - roomX / 2 - width * mix(0.06, 0.02, land) : width / 2;
  return { x: middle - cx * scale, y: 60 + roomY / 2 - cy * scale, scale };
}

function ground(land: number, connect: number, wide: boolean): string {
  const links = clamp(land * 2 - 1);
  const strips = (list: readonly Strip[], opacity: number) =>
    opacity > 0 ? list.map((strip) => tile(...strip, PINK, opacity)).join('') : '';
  return [
    land > 0 ? SERVICES.map(({ x, y }) => tile(x - 0.45, y - 0.45, PLOT + 0.9, PLOT + 0.9, GROUND, land)).join('') : '',
    tile(1.1, mix(9.2, 14.8, land), 1.4, wide || land > 0.5 ? 22 : 4, GROUND),
    strips(ROADS, connect),
    strips(STORE_LINKS, links),
  ].join('');
}

function buildings(lift: number, land: number, failed: boolean): Shape[] {
  return SERVICES.map(({ name, x, y }, floor) => {
    const moved = ease(clamp(land * 1.5 - floor * 0.12));
    return {
      kind: 'box',
      label: name,
      openings: OPENINGS[name],
      x: mix(0, x, moved),
      y: mix(START_Y, y, moved),
      z: mix(floor * (FLOOR + lift * 1.05), 0, moved) + Math.sin(moved * Math.PI) * 0.5,
      width: PLOT,
      height: FLOOR,
      roof: floor === SERVICES.length - 1 || moved > 0.9,
      finish: failed && name === 'reports' ? FINISH.failed : FINISH.paper,
    };
  });
}

const request = (x: number, y: number, z = 0, size = 0.6): Shape => ({
  kind: 'box', x: x - size / 2, y: y - size / 2, z, width: size, height: size, finish: FINISH.packet,
});

/** Requests walking up the road to the front door. */
function arrivals(seconds: number, land: number, wide: boolean): Shape[] {
  const door = mix(9.5, 15.1, land);
  const farthest = wide || land > 0.5 ? 13 : 3.8;
  return Array.from({ length: 7 }, (_, i) => (i + 1 - ((seconds * 0.5) % 1)) * 1.7)
    .map((distance) => ({ distance, size: 0.6 * clamp((farthest - distance) * 1.5) }))
    .filter(({ size }) => size > 0.02)
    .map(({ distance, size }) => request(1.8, door + distance, 0, size));
}

/** Calls between services, and events that wait in the queue once reports is down. */
function traffic(seconds: number, failed: boolean): Shape[] {
  const phase = (offset: number) => (seconds * 0.55 + offset) % 1;
  return [
    request(1.8, mix(11, 9.5, phase(0))),
    request(1.8, mix(5.3, 3.9, phase(0.4))),
    request(mix(-0.3, -1.7, phase(0.7)), 7.4),
    ...(failed
      ? [0, 1, 2, 3].map((i) => request(6.4 - i * 0.78, 7.4, 0.3))
      : [0, 1, 2].map((i) => request(3.9 + ((seconds * 0.35 + i / 3) % 1) * 2.6, 7.4, 0.3))),
  ];
}

export function renderScene(frame: SceneFrame): string {
  const { stage, seconds, wide } = frame;
  const lift = clamp(stage);
  const land = clamp(stage - 1);
  const connect = clamp(stage - 2);
  const failed = stage > 3.4;
  const { x, y, scale } = placeScene(frame);

  const shapes: Shape[] = buildings(lift, land, failed);
  const grown = clamp(land * 2 - 1);
  if (grown > 0) {
    shapes.push(...STORES.map(([sx, sy]): Shape => ({ kind: 'silo', x: sx, y: sy, radius: 0.95, height: 0.2 + 1.5 * grown })));
  }
  if (connect > 0) {
    shapes.push({
      kind: 'box', x: 3.6, y: 6.8, width: 3.2 * connect, depth: 1.2, height: 0.3,
      finish: FINISH.queue, shadow: false, order: 9.3,
    });
  }
  shapes.push(...arrivals(seconds, land, wide));
  if (connect > 0.9) shapes.push(...traffic(seconds, failed));

  const lines =
    hairline(DRAFTING_GRID, 0.2) +
    (land < 1 ? hairline(CORNER_LINES, 0.55 * (1 - land), lift > 0 ? ' stroke-dasharray="5 5"' : '') : '');
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(3)})">${lines}${ground(land, connect, wide)}${drawShapes(shapes, SHADOW.onVermilion)}</g>`;
}

/** The part of a 400 by 700 frame that holds the drawing. */
export const STILL_VIEWBOX = '0 55 400 385';
export const renderStill = (stage: number): string =>
  renderScene({ stage, seconds: 0.3, width: 400, height: 700, wide: false });
