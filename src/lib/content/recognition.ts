/** Rules for which certifications and awards are shown, and how their dates are written. */
import type { Skills } from './schemas';

export interface Recognition {
  readonly title: string;
  readonly when: string;
}

const monthName = (month: string): string =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** Leaves out the certifications whose last valid month is over. */
export const currentRecognition = (items: Skills['recognition'], now: Date): Recognition[] =>
  items
    .filter(({ until }) => until === undefined || until >= now.toISOString().slice(0, 7))
    .map(({ title, when, until }) => ({ title, when: until === undefined ? when! : `to ${monthName(until)}` }));
