/** Sizes giant headings so that every line fills the width of its container. */
import { isWide } from './dom';

const TRIAL = 100;
/** Leaves a hair of room so that rounding never causes overflow. */
const SAFETY = 0.995;

/** On short screens the name stops growing here, to leave room for the drawing. */
const MOST_OF_SCREEN = 0.32;
const LINE_HEIGHT = 0.8;

const sizeFor = (room: number, trialWidth: number): number => ((TRIAL * room) / trialWidth) * SAFETY;

interface Trial {
  readonly heading: HTMLElement;
  readonly lines: HTMLElement[];
  readonly room: number;
  readonly onOneLine: boolean;
}

/** Returns a function that applies the final sizes, so that every heading is read before any changes. */
function measureTrial({ heading, lines, room, onOneLine }: Trial): () => void {
  if (onOneLine) {
    const from = lines[0]!.getBoundingClientRect().left;
    const to = lines.at(-1)!.getBoundingClientRect().right;
    const tallest = (innerHeight * MOST_OF_SCREEN) / LINE_HEIGHT;
    return () => (heading.style.fontSize = `${Math.min(sizeFor(room, to - from), tallest)}px`);
  }
  const widths = lines.map((line) => line.getBoundingClientRect().width);
  return () => lines.forEach((line, i) => (line.style.fontSize = `${sizeFor(room, widths[i]!)}px`));
}

/** Reads and changes in separate steps, because every read after a change lays out the whole page again. */
export function fitHeadings(): void {
  const wide = isWide();
  const trials = [...document.querySelectorAll<HTMLElement>('.fit')].map((heading): Trial => ({
    heading,
    lines: [...heading.querySelectorAll<HTMLElement>(':scope > span')],
    room: heading.clientWidth,
    onOneLine: heading.tagName === 'H1' && wide,
  }));
  for (const { heading, lines } of trials) {
    heading.style.fontSize = `${TRIAL}px`;
    for (const line of lines) line.style.fontSize = 'inherit';
  }
  for (const apply of trials.map(measureTrial)) apply();
}
