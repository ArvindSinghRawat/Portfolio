import { describe, expect, it } from 'vitest';
import { FINISH } from '../../../src/lib/iso/palette';
import { drawBox, drawingOrder, drawShadow, drawShapes, drawSilo, type Box, type Silo } from '../../../src/lib/iso/shapes';

const box: Box = { kind: 'box', x: 1, y: 2, z: 3, width: 4, depth: 5, height: 6 };
const silo: Silo = { kind: 'silo', x: 1, y: 2, z: 3, radius: 2, height: 4 };
const paths = (svg: string) => svg.match(/<path/g)?.length ?? 0;

describe('boxes', () => {
  it('has a left, right and top face, in that order', () => {
    expect(drawBox(box)).toMatchInlineSnapshot(`"<path d="M-5.196 1L-1.732 3L-1.732 -3L-5.196 -5Z" fill="#ffe1d8"/><path d="M-1.732 3L2.598 0.5L2.598 -5.5L-1.732 -3Z" fill="#1b1110"/><path d="M-0.866 -7.5L2.598 -5.5L-1.732 -3L-5.196 -5Z" fill="#fff"/>"`);
    expect([...drawBox(box).matchAll(/fill="(.*?)"/g)].map((m) => m[1])).toEqual([
      FINISH.paper.left, FINISH.paper.right, FINISH.paper.top,
    ]);
  });

  it('is square and on the ground unless told otherwise', () => {
    const { z: _z, depth: _d, ...plain } = box;
    expect(drawBox(plain)).toBe(drawBox({ ...plain, z: 0, depth: 4 }));
  });

  it('adds windows on the right-hand face', () => {
    const svg = drawBox({ ...box, openings: [[0.1, 0.4, 0.2, 0.7]] });
    expect(paths(svg)).toBe(4);
    expect(svg).toContain(FINISH.paper.detail);
    expect(svg).toMatchSnapshot();
  });

  it('insets the roof', () => {
    const svg = drawBox({ ...box, roof: true });
    expect(paths(svg)).toBe(4);
    expect(svg).toMatchSnapshot();
  });

  it('labels the left face in ink, or white on a failed service', () => {
    expect(drawBox(box)).not.toContain('<text');
    expect(drawBox({ ...box, label: 'orders' })).toMatch(
      /<text transform="matrix\(0\.866 \.5 0 1 -4\.954 -0\.84\)" font-size="\.66" fill="#1b1110">orders<\/text>/,
    );
    expect(drawBox({ ...box, label: 'orders', finish: FINISH.failed })).toContain('fill="#fff">orders');
  });
});

describe('silos', () => {
  it('draws a cylinder with two rings', () => {
    expect(drawSilo(silo)).toMatchSnapshot();
    expect(drawSilo({ ...silo, finish: FINISH.clay })).toContain(FINISH.clay.left);
  });

  it('stands on the ground unless told otherwise', () => {
    const { z: _z, ...plain } = silo;
    expect(drawSilo(plain)).toBe(drawSilo({ ...plain, z: 0 }));
  });
});

describe('shadows', () => {
  it('moves back as a shape rises', () => {
    expect(drawShadow(box, 'black')).toMatchSnapshot();
    expect(drawShadow(silo, 'black')).toMatchSnapshot();
    const { z: _z, ...plain } = box;
    expect(drawShadow(plain, 'black')).toBe(drawShadow({ ...plain, z: 0 }, 'black'));
  });

  it('can be turned off', () => {
    expect(drawShadow({ ...box, shadow: false }, 'black')).toBe('');
    expect(drawShadow({ ...silo, shadow: false }, 'black')).toBe('');
  });
});

describe('drawing order', () => {
  it('uses the centre of each shape, unless an order is given', () => {
    expect(drawingOrder(box)).toBe(7.5);
    expect(drawingOrder(silo)).toBe(3);
    expect(drawingOrder({ ...box, order: 0 })).toBe(0);
  });

  it('draws shadows first, then shapes from back to front and bottom to top', () => {
    const at = (label: string, x: number, z?: number): Box => ({ kind: 'box', x, y: 0, z, width: 1, height: 1, label });
    const svg = drawShapes([at('front', 5), at('upper', 1, 2), at('ground', 1), at('back', 0), silo], 'black');
    expect([...svg.matchAll(/>(\w+)<\/text>/g)].map((m) => m[1])).toEqual(['back', 'ground', 'upper', 'front']);
    expect(svg.lastIndexOf('black')).toBeLessThan(svg.indexOf(FINISH.paper.left));
    expect(svg.match(/black/g)).toHaveLength(5);
    expect(svg).toContain('<ellipse');
  });

  it('does not reorder the list it is given', () => {
    const shapes = [{ ...box, x: 9 }, box];
    drawShapes(shapes, 'black');
    expect(shapes[0]!.x).toBe(9);
  });
});
