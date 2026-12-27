/** The kit of parts: boxes and storage silos, drawn back to front. */
import { COS30, polygon, project } from './geometry';
import { FINISH, INK, type Finish } from './palette';

/** A window on the right-hand face, as fractions of that face. */
export type Opening = readonly [from: number, to: number, bottom: number, top: number];

interface Placed {
  readonly x: number;
  readonly y: number;
  readonly z?: number;
  readonly finish?: Finish;
  readonly shadow?: boolean;
  /** Overrides the drawing order when position alone gets it wrong. */
  readonly order?: number;
}

export interface Box extends Placed {
  readonly kind: 'box';
  readonly width: number;
  readonly depth?: number;
  readonly height: number;
  readonly label?: string;
  readonly openings?: readonly Opening[];
  readonly roof?: boolean;
}

export interface Silo extends Placed {
  readonly kind: 'silo';
  readonly radius: number;
  readonly height: number;
}

export type Shape = Box | Silo;

const ROOF_INSET = 0.5;
const num = (value: number): string => String(Number(value.toFixed(3)));
const depthOf = (box: Box): number => box.depth ?? box.width;

export function drawBox(box: Box): string {
  const { x, y, z = 0, width, height, finish = FINISH.paper } = box;
  const right = x + width;
  const front = y + depthOf(box);
  const top = z + height;
  const onRightFace = (along: number, up: number) =>
    project(right, front - along * depthOf(box), z + up * height);

  const parts = [
    polygon(
      [project(x, front, z), project(right, front, z), project(right, front, top), project(x, front, top)],
      finish.left,
    ),
    polygon([onRightFace(0, 0), onRightFace(1, 0), onRightFace(1, 1), onRightFace(0, 1)], finish.right),
    polygon(
      [project(x, y, top), project(right, y, top), project(right, front, top), project(x, front, top)],
      finish.top,
    ),
    ...(box.openings ?? []).map(([from, to, bottom, up]) =>
      polygon(
        [onRightFace(from, bottom), onRightFace(to, bottom), onRightFace(to, up), onRightFace(from, up)],
        finish.detail,
      ),
    ),
  ];

  if (box.label) {
    const [left, base] = project(x + 0.28, front, z + height * 0.33);
    const ink = finish === FINISH.failed ? '#fff' : INK;
    parts.push(
      `<text transform="matrix(${COS30} .5 0 1 ${num(left)} ${num(base)})" font-size=".66" fill="${ink}">${box.label}</text>`,
    );
  }
  if (box.roof) {
    const i = ROOF_INSET;
    parts.push(
      polygon(
        [
          project(x + i, y + i, top),
          project(right - i, y + i, top),
          project(right - i, front - i, top),
          project(x + i, front - i, top),
        ],
        finish.left,
      ),
    );
  }
  return parts.join('');
}

export function drawSilo(silo: Silo): string {
  const { x, y, z = 0, radius, height, finish = FINISH.paper } = silo;
  const [centre, base] = project(x, y, z);
  const rx = radius * 1.2247;
  const ry = radius * 0.7071;
  const top = base - height;
  const left = num(centre - rx);
  const right = num(centre + rx);
  const arc = `A${num(rx)} ${num(ry)} 0 0 0 ${right}`;
  const ring = (at: number): string =>
    `<path d="M${left} ${num(top + height * at)}${arc} ${num(top + height * at)}" fill="none" stroke="${finish.detail}" stroke-width=".09"/>`;

  return [
    `<path d="M${left} ${num(top)}V${num(base)}${arc} ${num(base)}V${num(top)}Z" fill="${finish.left}"/>`,
    `<path d="M${num(centre + rx * 0.25)} ${num(top)}V${num(base + ry * 0.968)}${arc} ${num(base)}V${num(top)}Z" fill="${finish.right}"/>`,
    ring(0.36),
    ring(0.68),
    `<ellipse cx="${num(centre)}" cy="${num(top)}" rx="${num(rx)}" ry="${num(ry)}" fill="${finish.top}"/>`,
  ].join('');
}

export function drawShadow(shape: Shape, fill: string): string {
  if (shape.shadow === false) return '';
  if (shape.kind === 'silo') {
    const { x, y, radius: r, height } = shape;
    const back = y - r * 0.7 - height * 0.7;
    const front = y + r * 0.3;
    return polygon(
      [project(x - r * 0.8, back), project(x + r * 0.8, back), project(x + r * 0.8, front), project(x - r * 0.8, front)],
      fill,
    );
  }
  const { x, y, z = 0, width, height } = shape;
  const back = y - z * 0.5 - height * 0.5;
  const front = y + depthOf(shape) - z * 0.5;
  return polygon([project(x, back), project(x + width, back), project(x + width, front), project(x, front)], fill);
}

/** Bigger means nearer to the viewer, so drawn later. */
export function drawingOrder(shape: Shape): number {
  if (shape.order !== undefined) return shape.order;
  if (shape.kind === 'silo') return shape.x + shape.y;
  return shape.x + shape.y + (shape.width + depthOf(shape)) / 2;
}

/** Draw every shadow first, then the shapes from back to front. */
export function drawShapes(shapes: readonly Shape[], shadow: string): string {
  const sorted = [...shapes].sort(
    (a, b) => drawingOrder(a) - drawingOrder(b) || (a.z ?? 0) - (b.z ?? 0),
  );
  return (
    shapes.map((shape) => drawShadow(shape, shadow)).join('') +
    sorted.map((shape) => (shape.kind === 'silo' ? drawSilo(shape) : drawBox(shape))).join('')
  );
}
