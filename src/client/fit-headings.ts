/** Sizes giant headings so that every line fills the width of its container. */
import { isWide } from './dom';

const TRIAL = 100;
/** Leaves a hair of room so that rounding never causes overflow. */
const SAFETY = 0.995;

/** On short screens the name stops growing here, to leave room for the drawing. */
const MOST_OF_SCREEN = 0.32;
const LINE_HEIGHT = 0.8;

const sizeFor = (room: number, trialWidth: number): number => ((TRIAL * room) / trialWidth) * SAFETY;

function fitHeading(heading: HTMLElement, onOneLine: boolean): void {
  const lines = [...heading.querySelectorAll<HTMLElement>(':scope > span')];
  const room = heading.clientWidth;
  heading.style.fontSize = `${TRIAL}px`;
  for (const line of lines) line.style.fontSize = '';
  if (onOneLine) {
    const from = lines[0]!.getBoundingClientRect().left;
    const to = lines.at(-1)!.getBoundingClientRect().right;
    const tallest = (innerHeight * MOST_OF_SCREEN) / LINE_HEIGHT;
    heading.style.fontSize = `${Math.min(sizeFor(room, to - from), tallest)}px`;
  } else {
    const widths = lines.map((line) => line.getBoundingClientRect().width);
    lines.forEach((line, i) => (line.style.fontSize = `${sizeFor(room, widths[i]!)}px`));
  }
}

export function fitHeadings(): void {
  for (const heading of document.querySelectorAll<HTMLElement>('.fit')) {
    fitHeading(heading, heading.tagName === 'H1' && isWide());
  }
}
