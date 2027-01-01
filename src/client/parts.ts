/** Finds the parts of a post, so that it can be seen where readers stop. */
import type { Place } from '../lib/analytics/reading';

export interface Part {
  readonly name: string;
  readonly words: number;
  readonly place: () => Place;
}

/** Google Analytics cuts longer values. */
const LONGEST_NAME = 100;

export const countWords = (text: string): number => text.split(/\s+/).filter(Boolean).length;

/** A part starts at each large heading. What comes before the first one is the opening. */
export function findParts(): Part[] {
  const groups: HTMLElement[][] = [[]];
  for (const element of document.querySelectorAll<HTMLElement>('article > .text > *')) {
    if (element.tagName === 'H2') groups.push([]);
    groups.at(-1)!.push(element);
  }
  return groups
    .filter((elements) => elements.length > 0)
    .map((elements, i) => ({
      // The number keeps the parts in order in a report.
      name: `${i + 1}. ${i === 0 ? 'Opening' : elements[0]!.innerText}`.slice(0, LONGEST_NAME),
      words: countWords(elements.map(({ innerText }) => innerText).join(' ')),
      place: () => ({ top: elements[0]!.getBoundingClientRect().top, bottom: elements.at(-1)!.getBoundingClientRect().bottom }),
    }));
}
