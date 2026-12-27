/** The line that one request follows down the page, from the opening scene to "200 OK". */
import { clamp, mix, type Point } from '../iso/geometry';

export type Tone = 'light' | 'dark' | 'blue';

export interface Band {
  readonly top: number;
  readonly bottom: number;
  readonly tone: Tone;
}

/** Everything the route needs to know about the page, in pixels from its top left. */
export interface PageMetrics {
  readonly width: number;
  readonly height: number;
  readonly viewHeight: number;
  readonly wide: boolean;
  readonly storyBottom: number;
  /** Sections after the story, in order. The last one holds the arrival building. */
  readonly bands: readonly Band[];
  readonly arrival: Point;
}

export interface Stop {
  /** Where the reader is when the request passes this corner. */
  readonly reader: number;
  readonly x: number;
  readonly y: number;
  readonly travelled: number;
}

export interface Route {
  readonly stops: readonly Stop[];
  readonly length: number;
  readonly path: string;
}

/** Scrolling this far either side of a section edge moves the request across the page. */
const CROSSING = 110;

export const gutter = (width: number, wide: boolean): number => (wide ? Math.max(width * 0.05, 18) / 2 : 12);

const distance = (a: Point, b: Point): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
const level = (a: Point | undefined, b: Point | undefined): boolean => !!a && !!b && Math.abs(a[1] - b[1]) < 1;

function corners(page: PageMetrics): Point[] {
  const left = gutter(page.width, page.wide);
  const right = page.width - left;
  // Start where the belt in the opening scene leaves the picture.
  const points: Point[] = page.wide
    ? [[page.width * 0.14, page.storyBottom - 24], [page.width * 0.14, page.storyBottom]]
    : [[left, page.storyBottom - page.viewHeight * 0.62], [left, page.storyBottom]];

  let side = left;
  for (const band of page.bands.slice(0, -1)) {
    points.push([side, band.top], [side, band.bottom]);
    side = side === left ? right : left;
  }
  const last = points.at(-1)!;
  points.push([side, last[1]], [side, page.arrival[1]], page.arrival);
  return points.filter((point, i) => i === 0 || distance(points[i - 1]!, point) > 1);
}

export function planRoute(page: PageMetrics): Route {
  const points = corners(page);
  let travelled = 0;
  const stops = points.map((point, i): Stop => {
    const before = points[i - 1];
    if (before) travelled += distance(before, point);
    const leaving = level(point, points[i + 1]) ? CROSSING : 0;
    const arriving = level(before, point) ? CROSSING : 0;
    return { reader: point[1] - leaving + arriving, x: point[0], y: point[1], travelled };
  });
  return {
    stops,
    length: travelled,
    path: `M${points.map((point) => point.map((v) => v.toFixed(1)).join(' ')).join('L')}`,
  };
}

/** The point on the page that the reader has reached. At the very end, that is the end of the route. */
export function readerPosition(scrolled: number, viewHeight: number, pageHeight: number): number {
  const reached = scrolled + viewHeight * 0.55;
  return reached > pageHeight - viewHeight * 0.45 - 30 ? Infinity : reached;
}

/** Where the request is for a reader position, or undefined before it sets off. */
export function requestAt(route: Route, reader: number): { x: number; y: number; travelled: number } | undefined {
  const { stops } = route;
  if (!stops.length || reader < stops[0]!.reader) return undefined;
  const next = stops.findIndex((stop) => stop.reader > reader);
  if (next === -1) return stops.at(-1);
  const from = stops[next - 1]!;
  const to = stops[next]!;
  const t = clamp((reader - from.reader) / (to.reader - from.reader));
  return {
    x: mix(from.x, to.x, t),
    y: mix(from.y, to.y, t),
    travelled: mix(from.travelled, to.travelled, t),
  };
}

export const toneAt = (bands: readonly Band[], y: number): Tone =>
  bands.find((band) => y >= band.top && y < band.bottom)?.tone ?? 'light';

const LINE_COLOUR: Record<Tone, string> = { light: '#2b45ff', dark: '#8d9dff', blue: '#fff' };
const TONES: readonly Tone[] = ['light', 'dark', 'blue'];

/** The route drawn once per background colour, each copy clipped to its own sections. */
export function routeMarkup(route: Route, page: PageMetrics): string {
  const areas: readonly Band[] = [{ top: 0, bottom: page.storyBottom, tone: 'light' }, ...page.bands];
  const clip = (tone: Tone): string =>
    areas
      .filter((area) => area.tone === tone)
      .map(({ top, bottom }) => `<rect y="${top}" width="${page.width}" height="${bottom - top}"/>`)
      .join('');
  return TONES.map(
    (tone) =>
      `<clipPath id="route-${tone}">${clip(tone)}</clipPath><g clip-path="url(#route-${tone})" stroke="${LINE_COLOUR[tone]}">` +
      `<path d="${route.path}" stroke-opacity=".35" stroke-dasharray="2 9"/><path data-travelled d="${route.path}"/></g>`,
  ).join('');
}
