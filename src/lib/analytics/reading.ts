/** Works out which sections a visitor saw, and which they read instead of skimming past. */

export interface Section {
  readonly name: string;
  readonly words: number;
}

/** Where a section is on the screen, in pixels from the top of the window. */
export interface Place {
  readonly top: number;
  readonly bottom: number;
}

export interface ReadingEvent {
  readonly name: 'section_view' | 'section_read';
  readonly section: string;
}

/** A section counts as seen after this long without a break, so scrolling past does not count. */
export const SEEN_MS = 1000;
/** Even a section with few words needs this long to be read. */
export const SHORTEST_READ_MS = 3000;
const WORDS_A_MINUTE = 240;

/** Half the time an ordinary reader takes, so that quick readers count too. */
export const readMs = (words: number): number => Math.max(SHORTEST_READ_MS, ((words / WORDS_A_MINUTE) * 60_000) / 2);

/** In view: the section fills half of the window, or half of the section is showing. */
export function inView({ top, bottom }: Place, viewHeight: number): boolean {
  const showing = Math.min(bottom, viewHeight) - Math.max(top, 0);
  return showing > 0 && showing >= Math.min(viewHeight, bottom - top) / 2;
}

export interface Reading {
  /** Adds time spent with the sections at these places, and returns what happened for the first time. */
  readonly advance: (places: readonly Place[], viewHeight: number, elapsedMs: number) => ReadingEvent[];
  /** True when every section has been read, so there is nothing more to measure. */
  readonly finished: () => boolean;
}

export function createReading(sections: readonly Section[]): Reading {
  const progress = sections.map(({ name, words }) => ({
    name, needed: readMs(words), unbroken: 0, total: 0, reachedEnd: false, seen: false, read: false,
  }));

  const advance: Reading['advance'] = (places, viewHeight, elapsedMs) => {
    const events: ReadingEvent[] = [];
    progress.forEach((section, i) => {
      const place = places[i]!;
      if (!inView(place, viewHeight)) {
        section.unbroken = 0;
        return;
      }
      section.unbroken += elapsedMs;
      section.total += elapsedMs;
      // The last lines sit a little above the section's edge.
      section.reachedEnd ||= place.bottom <= viewHeight * 1.25;
      if (!section.seen && section.unbroken >= SEEN_MS) {
        section.seen = true;
        events.push({ name: 'section_view', section: section.name });
      }
      if (section.seen && !section.read && section.reachedEnd && section.total >= section.needed) {
        section.read = true;
        events.push({ name: 'section_read', section: section.name });
      }
    });
    return events;
  };

  return { advance, finished: () => progress.every(({ read }) => read) };
}
