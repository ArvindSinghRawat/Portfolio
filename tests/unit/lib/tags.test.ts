import { describe, expect, it } from 'vitest';
import { TAG_COLOURS, tagColour, tagLabel } from '../../../src/lib/content/tags';

/** How bright a colour looks, from 0 to 1. See https://www.w3.org/TR/WCAG22/#dfn-relative-luminance. */
function luminance(colour: string): number {
  const [red, green, blue] = [1, 3, 5].map((at) => {
    const part = parseInt(colour.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}

describe('the colour of a tag', () => {
  it('stays the same from one build to the next', () => {
    const names = ['Observability', 'OpenTelemetry', 'Architecture', 'Java', 'Kafka', 'Travel', 'यात्रा'];
    expect(Object.fromEntries(names.map((name) => [name, TAG_COLOURS.indexOf(tagColour(name))]))).toMatchInlineSnapshot(`
      {
        "Architecture": 2,
        "Java": 5,
        "Kafka": 1,
        "Observability": 6,
        "OpenTelemetry": 4,
        "Travel": 1,
        "यात्रा": 4,
      }
    `);
  });

  it('ignores capitals and extra spaces', () => {
    for (const tag of ['event driven', 'spring boot', 'load testing', 'system design', 'home cooking']) {
      expect(tagColour(`  ${tag.toUpperCase().replace(' ', '   ')} `)).toBe(tagColour(tag));
    }
  });

  it('makes use of every colour', () => {
    const used = new Set(Array.from({ length: 200 }, (_, i) => tagColour(`tag ${i}`)));
    expect(used.size).toBe(TAG_COLOURS.length);
  });

  it.each(TAG_COLOURS)('can be read: $text on $background', ({ background, text }) => {
    const [dark, light] = [luminance(background), luminance(text)].sort((a, b) => a - b);
    expect((light! + 0.05) / (dark! + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});

it.each([
  ['distributed tracing', 'Distributed tracing'],
  ['  spring   Boot ', 'Spring Boot'],
  ['OpenTelemetry', 'OpenTelemetry'],
  ['AWS', 'AWS'],
])('the tag "%s" is shown as "%s"', (tag, label) => {
  expect(tagLabel(tag)).toBe(label);
});
