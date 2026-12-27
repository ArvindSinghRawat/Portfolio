/** How far the reader is through the opening story, and what shows when. */
import { clamp, ease } from '../iso/geometry';

export const LAST_STAGE = 4;
/** The extra lets the last stage rest on screen before the story ends. */
export const STORY_LENGTH = 4.35;

/** Position in the story, from 0 to STORY_LENGTH. */
export const storyPosition = (scrolledPast: number, storyHeight: number, viewHeight: number): number =>
  clamp(scrolledPast / (storyHeight - viewHeight)) * STORY_LENGTH;

/** Turns a position into a drawing stage. Each stage holds still, moves, then holds again. */
export function stageAt(position: number, steps: boolean): number {
  const from = Math.min(LAST_STAGE, Math.floor(position));
  if (from === LAST_STAGE) return LAST_STAGE;
  const along = position - from;
  return from + (steps ? Math.round(along) : ease(clamp((along - 0.3) / 0.5)));
}

export const captionOpacity = (stage: number, caption: number): number =>
  clamp(1 - Math.abs(stage - caption) * 2.4);

export const captionShift = (stage: number, caption: number): number => (caption - stage) * 46;

const SLOW_FRAME_MS = 42;
/** Longer gaps come from a hidden tab, not a slow device. */
const PAUSED_MS = 400;
const SAMPLE = 90;

/** Watches the first frames. Returns true once the device has proved too slow to animate. */
export function slowDeviceDetector(): (frameTime: number) => boolean {
  let previous: number | undefined;
  let seen = 0;
  let slow = 0;
  return (frameTime) => {
    const gap = previous === undefined ? PAUSED_MS : frameTime - previous;
    previous = frameTime;
    if (gap < PAUSED_MS && seen < SAMPLE) {
      seen += 1;
      if (gap > SLOW_FRAME_MS) slow += 1;
    }
    return slow > SAMPLE / 2;
  };
}

const REST_AFTER_MS = 4000;

/**
 * A clock for the requests that keeps moving for four seconds after the last scroll, then rests.
 * Endless movement distracts people from reading, and drains the battery.
 */
export function restingClock(): (time: number, position: number) => number {
  let seconds = 0;
  let previous: number | undefined;
  let lastPosition: number | undefined;
  let moved = 0;
  return (time, position) => {
    if (position !== lastPosition) moved = time;
    if (previous !== undefined && time - moved < REST_AFTER_MS) {
      seconds += Math.min(time - previous, PAUSED_MS) / 1000;
    }
    previous = time;
    lastPosition = position;
    return seconds;
  };
}
