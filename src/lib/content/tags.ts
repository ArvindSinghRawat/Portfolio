/** How a post's tags look. A tag always gets the same colour, because its name decides it. */
import { COBALT, INK, PINK, VERMILION } from '../iso/palette';

export interface TagColour {
  readonly background: string;
  readonly text: string;
}

/** Changing the order or the number of these gives existing tags other colours. */
export const TAG_COLOURS: readonly TagColour[] = [
  { background: PINK, text: INK },
  { background: COBALT, text: '#ffffff' },
  { background: VERMILION, text: INK },
  { background: INK, text: '#ffffff' },
  { background: '#8d9dff', text: INK },
  { background: '#6a2a1c', text: '#ffffff' },
  { background: '#ffb7a3', text: INK },
  { background: '#1525a6', text: '#ffffff' },
];

/** The FNV-1a hash, which gives similar names very different numbers. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) value = Math.imul(value ^ byte, 0x01000193) >>> 0;
  return value;
}

/** Ignores capitals and extra spaces, so "java" and "Java" match. */
export const tagColour = (tag: string): TagColour =>
  TAG_COLOURS[hash(tag.trim().replace(/\s+/g, ' ').toLowerCase()) % TAG_COLOURS.length]!;

/** Starts with a capital. The rest stays as written, so that names such as OpenTelemetry and AWS survive. */
export function tagLabel(tag: string): string {
  const text = tag.trim().replace(/\s+/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
