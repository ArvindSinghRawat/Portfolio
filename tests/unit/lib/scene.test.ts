import { describe, expect, it } from 'vitest';
import { placeScene, renderScene, renderStill, STILL_VIEWBOX, type SceneFrame } from '../../../src/lib/story/scene';
import { FINISH } from '../../../src/lib/iso/palette';
import { svgFile } from '../svg';

const wide: SceneFrame = { stage: 0, seconds: 0.3, width: 1366, height: 768, wide: true, reserve: 220 };
const narrow: SceneFrame = { stage: 0, seconds: 0.3, width: 390, height: 780, wide: false, reserve: 300 };
const labels = (svg: string) => [...svg.matchAll(/>(\w+)<\/text>/g)].map((m) => m[1]).sort();
const packets = (svg: string) => svg.split(`fill="${FINISH.packet.top}"`).length - 1;

describe('the opening scene', () => {
  it.each([
    [0, 'whole'], [0.5, 'lifting'], [1, 'seams'], [1.5, 'swinging'], [1.8, 'landing'], [2, 'separate'],
    [2.5, 'joining'], [3, 'connected'], [4, 'one-down'],
  ])('stage %s matches the approved drawing', async (stage, name) => {
    const { width, height } = wide;
    await expect(svgFile(`0 0 ${width} ${height}`, renderScene({ ...wide, stage, seconds: 1.7 }))).toMatchFileSnapshot(
      `../drawings/scene-${name}.svg`,
    );
  });

  it.each([0, 1.4, 4])('stage %s fits a phone', async (stage) => {
    await expect(svgFile('0 0 390 780', renderScene({ ...narrow, stage }))).toMatchFileSnapshot(
      `../drawings/scene-phone-${stage}.svg`,
    );
  });

  it('always shows all five services', () => {
    for (const stage of [0, 1, 2, 3, 4]) {
      expect(labels(renderScene({ ...wide, stage }))).toEqual(['gateway', 'orders', 'payments', 'reports', 'search']);
    }
  });

  it('fails only reports, and only in the last stage', () => {
    expect(renderScene({ ...wide, stage: 3.4 })).not.toContain(FINISH.failed.top);
    const down = renderScene({ ...wide, stage: 3.5 });
    expect(down.split(`fill="${FINISH.failed.left}"`)).toHaveLength(3);
    expect(down).toMatch(/fill="#fff">reports/);
  });

  it('starts traffic between services once they are almost connected', () => {
    expect(packets(renderScene({ ...wide, stage: 2.9 }))).toBe(7);
    expect(packets(renderScene({ ...wide, stage: 2.95 }))).toBe(13);
    expect(packets(renderScene({ ...wide, stage: 4 }))).toBe(14);
  });

  it('keeps events waiting while reports is down', () => {
    const waiting = (seconds: number) => {
      const svg = renderScene({ ...wide, stage: 4, seconds });
      return svg.slice(svg.indexOf(FINISH.failed.top));
    };
    expect(waiting(0.1)).not.toBe('');
    expect(renderScene({ ...wide, stage: 3, seconds: 0.1 })).not.toBe(renderScene({ ...wide, stage: 3, seconds: 0.2 }));
  });

  it('shows fewer requests on a phone until the services land', () => {
    expect(packets(renderScene(narrow))).toBe(2);
    expect(packets(renderScene({ ...narrow, stage: 1.5 }))).toBe(2);
    expect(packets(renderScene({ ...narrow, stage: 1.51 }))).toBe(7);
  });

  it('draws the light version as a small still', async () => {
    expect(STILL_VIEWBOX).toBe('0 55 400 385');
    expect(renderStill(2)).toBe(renderScene({ stage: 2, seconds: 0.3, width: 400, height: 700, wide: false }));
  });
});

describe('placing the scene', () => {
  it('leaves the reserved height free in the opening', () => {
    const tight = placeScene({ ...wide, reserve: 400 });
    const loose = placeScene({ ...wide, reserve: 200 });
    expect(tight.scale).toBeLessThan(loose.scale);
    expect(tight.scale).toBeCloseTo((768 - 400 - 60) / 12.6);
    expect(placeScene({ ...wide, stage: 1, reserve: 400 })).toEqual(placeScene({ ...wide, stage: 1, reserve: 200 }));
  });

  it('centres the drawing on phones and moves it aside on large screens', () => {
    const phone = placeScene({ ...narrow, stage: 2 });
    expect(phone.x - 3.7 * phone.scale).toBeCloseTo(195);
    const desktop = placeScene({ ...wide, stage: 2 });
    expect(desktop.x - 3.7 * desktop.scale).toBeGreaterThan(1366 / 2);
  });
});
