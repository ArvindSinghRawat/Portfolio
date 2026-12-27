import { describe, expect, it } from 'vitest';
import {
  captionOpacity, captionShift, restingClock, slowDeviceDetector, stageAt, STORY_LENGTH, storyPosition,
} from '../../../src/lib/story/progress';

describe('story position', () => {
  it('runs from the start to the end of the story and no further', () => {
    expect(storyPosition(-50, 3000, 1000)).toBe(0);
    expect(storyPosition(1000, 3000, 1000)).toBe(STORY_LENGTH / 2);
    expect(storyPosition(2000, 3000, 1000)).toBe(STORY_LENGTH);
    expect(storyPosition(9000, 3000, 1000)).toBe(STORY_LENGTH);
  });
});

describe('stages', () => {
  it('holds, moves, then holds again', () => {
    expect(stageAt(1.3, false)).toBe(1);
    expect(stageAt(1.55, false)).toBeCloseTo(1.5);
    expect(stageAt(1.4, false)).toBeCloseTo(1.104);
    expect(stageAt(1.8, false)).toBe(2);
  });

  it('jumps between stages when movement is off', () => {
    expect(stageAt(1.49, true)).toBe(1);
    expect(stageAt(1.5, true)).toBe(2);
  });

  it('rests on the last stage', () => {
    expect(stageAt(4, false)).toBe(4);
    expect(stageAt(STORY_LENGTH, false)).toBe(4);
    expect(stageAt(3.99, false)).toBe(4);
  });
});

describe('captions', () => {
  it('fades out on both sides of its stage', () => {
    expect(captionOpacity(2, 2)).toBe(1);
    expect(captionOpacity(1.75, 2)).toBeCloseTo(0.4);
    expect(captionOpacity(2.25, 2)).toBeCloseTo(0.4);
    expect(captionOpacity(3, 2)).toBe(0);
  });

  it('moves up as the story moves on', () => {
    expect(captionShift(2, 2)).toBe(0);
    expect(captionShift(1, 2)).toBe(46);
    expect(captionShift(3, 2)).toBe(-46);
  });
});

/** Feeds frames with the given gaps, and returns the last answer. */
const run = (gaps: number[]) => {
  const tooSlow = slowDeviceDetector();
  let time = 1000;
  let answer = tooSlow(time);
  for (const gap of gaps) answer = tooSlow((time += gap));
  return answer;
};
const frames = (count: number, gap: number) => Array<number>(count).fill(gap);

describe('slow devices', () => {
  it('needs more than half of the first 90 frames to be slow', () => {
    expect(run(frames(45, 43))).toBe(false);
    expect(run(frames(46, 43))).toBe(true);
  });

  it('accepts frames up to 42 ms', () => {
    expect(run(frames(90, 42))).toBe(false);
  });

  it('ignores the gap after a hidden tab', () => {
    expect(run(frames(90, 400))).toBe(false);
    expect(run(frames(46, 399))).toBe(true);
  });

  it('stops judging after 90 frames', () => {
    expect(run([...frames(90, 16), ...frames(90, 100)])).toBe(false);
    expect(run([...frames(44, 16), ...frames(46, 100)])).toBe(true);
    expect(run([...frames(45, 16), ...frames(46, 100)])).toBe(false);
  });
});

describe('the resting clock', () => {
  it('starts at zero and runs while the reader scrolls', () => {
    const clock = restingClock();
    expect(clock(5000, 0)).toBe(0);
    expect(clock(5100, 0.1)).toBeCloseTo(0.1);
    expect(clock(5300, 0.2)).toBeCloseTo(0.3);
  });

  it('rests four seconds after the last scroll, and starts again with the next', () => {
    const clock = restingClock();
    clock(0, 1);
    for (let time = 100; time < 4000; time += 100) clock(time, 1);
    const rested = clock(4000, 1);
    expect(rested).toBeCloseTo(3.9);
    expect(clock(4100, 1)).toBe(rested);
    expect(clock(4200, 2)).toBeCloseTo(rested + 0.1);
  });

  it('does not jump after a hidden tab', () => {
    const clock = restingClock();
    clock(0, 1);
    expect(clock(60_000, 2)).toBeCloseTo(0.4);
  });
});
