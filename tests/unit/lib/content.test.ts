import { describe, expect, it } from 'vitest';
import { formatDate, kindLabel, kindsToFilter, neighbours, readingMinutes, visiblePosts, type Kind } from '../../../src/lib/content/posts';
import * as schemas from '../../../src/lib/content/schemas';

const post = (day: number, draft = false) => ({ data: { draft, date: new Date(Date.UTC(2026, 0, day)) } });

describe('posts', () => {
  it('shows the newest first and hides drafts', () => {
    const [a, b, c] = [post(1), post(3, true), post(2)];
    expect(visiblePosts([a, b, c], false)).toEqual([c, a]);
    expect(visiblePosts([a, b, c], true)).toEqual([b, c, a]);
  });

  it('offers a choice of kind only when there are posts of both', () => {
    const kinds = (...names: Kind[]) => kindsToFilter(names.map((kind) => ({ data: { kind } })));
    expect(kinds()).toEqual([]);
    expect(kinds('technical', 'technical')).toEqual([]);
    expect(kinds('personal')).toEqual([]);
    expect(kinds('personal', 'technical', 'personal')).toEqual(['technical', 'personal']);
    expect(['technical', 'personal'].map((kind) => kindLabel(kind as Kind))).toEqual(['Technical', 'Personal']);
  });

  it('finds the posts just before and just after one', () => {
    const [newest, middle, oldest] = [{ id: 'c' }, { id: 'b' }, { id: 'a' }];
    const list = [newest, middle, oldest];
    expect(neighbours(list, 'c')).toEqual({ previous: middle, next: undefined });
    expect(neighbours(list, 'b')).toEqual({ previous: oldest, next: newest });
    expect(neighbours(list, 'a')).toEqual({ previous: undefined, next: middle });
  });

  it('estimates reading time from the words alone', () => {
    const words = (count: number) => Array(count).fill("don't").join(' ');
    expect(readingMinutes('')).toBe(1);
    expect(readingMinutes('- - -')).toBe(1);
    expect(readingMinutes(words(344))).toBe(1);
    expect(readingMinutes(words(345))).toBe(2);
    expect(readingMinutes(`${words(300)}\n\`\`\`java\n${words(900)}\n\`\`\`\n<Figure caption="${words(400)}" />`)).toBe(1);
    expect(readingMinutes(`\`\`\`\na\n\`\`\`${words(460)}\`\`\`\nb\n\`\`\``)).toBe(2);
  });

  it('writes dates in full, the same in every time zone', () => {
    expect(formatDate(new Date('2026-12-27T23:59:00Z'))).toBe('27 Dec 2026');
  });
});

const valid = {
  siteSchema: {
    name: 'A', role: 'B', employer: 'C', location: 'D', title: 'E', description: 'F', topics: ['G'],
    profiles: [{ label: 'H', url: 'https://example.com' }],
  },
  storySchema: { introduction: 'A', invitation: 'B', drawing: 'C', steps: Array(4).fill({ title: 'D', text: 'E' }) },
  workSchema: {
    order: 1, title: 'A', result: { headline: 'B', detail: 'C' }, artwork: 'latency', drawing: 'E',
    tone: 'dark', role: 'F', context: 'G', decision: 'H', part: 'J', outcome: 'I', post: 'K',
  },
  aboutSchema: {
    heading: 'Z', title: 'A', portrait: 'B', paragraphs: ['C'], quote: { published: false, text: 'D', source: 'E', link: { label: 'I', url: 'https://example.com' } }, pathTitle: 'F',
    path: Array(5).fill({ year: 2026, title: 'G', text: 'H' }),
  },
  analyticsSchema: { measurementId: 'G-AB12', question: 'A', shortQuestion: 'L', allow: 'B', decline: 'C', change: 'D', opinion: { question: 'E', yes: 'F', no: 'G', thanks: 'H', why: 'I', reasons: ['J', 'K'] } },
  skillsSchema: {
    title: 'A', groups: [{ label: 'B', items: ['C'] }], recognitionTitle: 'D', recognition: [{ title: 'E', when: 'F' }, { title: 'G', until: '2027-12' }],
  },
  writingSchema: { title: 'A', description: 'B', planned: [{ title: 'C' }, { title: 'D', summary: 'E' }], share: { title: 'F', copy: 'G', copied: 'H', failed: 'I' } },
  contactSchema: { lines: ['A', 'B'], note: 'C' },
  postSchema: {
    title: 'A', description: 'B', date: new Date('2026-12-27'), kind: 'personal', tags: ['C'], draft: true, picture: 'previews/a.png',
  },
} satisfies Record<keyof typeof schemas & `${string}Schema`, unknown>;
type Name = keyof typeof valid;

/** The field that the schema complains about first. */
const complaint = (name: Name, change: object) =>
  schemas[name].safeParse({ ...valid[name], ...change }).error?.issues[0]?.path.join('.');

describe('content rules', () => {
  it.each(Object.keys(valid) as Name[])('%s accepts good content and refuses unknown fields', (name) => {
    expect(schemas[name].safeParse(valid[name]).error).toBeUndefined();
    expect(schemas[name].safeParse({ ...valid[name], typo: 1 }).success).toBe(false);
    for (const field of Object.keys(valid[name])) {
      if (['quote', 'tags', 'draft', 'picture', 'measurementId', 'outcome', 'post'].includes(field)) continue;
      expect(complaint(name, { [field]: undefined })).toBe(field);
    }
  });

  it.each<[Name, object, string]>([
    ['siteSchema', { name: '   ' }, 'name'],
    ['siteSchema', { description: 'x'.repeat(201) }, 'description'],
    ['siteSchema', { topics: [] }, 'topics'],
    ['siteSchema', { profiles: [] }, 'profiles'],
    ['siteSchema', { profiles: [{ label: 'x', url: 'http://example.com' }] }, 'profiles.0.url'],
    ['siteSchema', { profiles: [{ label: 'x', url: 'https://example.com', typo: 1 }] }, 'profiles.0'],
    ['storySchema', { steps: [{ title: 'D', text: 'E' }] }, 'steps'],
    ['storySchema', { steps: Array(4).fill({ title: 'D' }) }, 'steps.0.text'],
    ['workSchema', { order: 1.5 }, 'order'],
    ['workSchema', { artwork: 'rocket' }, 'artwork'],
    ['workSchema', { tone: 'green' }, 'tone'],
    ['workSchema', { outcome: ' ' }, 'outcome'],
    ['workSchema', { result: {} }, 'result.headline'],
    ['aboutSchema', { paragraphs: [] }, 'paragraphs'],
    ['aboutSchema', { quote: { text: 'x', source: 'y' } }, 'quote.published'],
    ['aboutSchema', { quote: { published: true, text: 'x', source: 'y', link: { label: 'z', url: 'http://example.com' } } }, 'quote.link.url'],
    ['aboutSchema', { path: [] }, 'path'],
    ['aboutSchema', { path: Array(5).fill({ year: 26, title: 'x', text: 'y' }) }, 'path.0.year'],
    ['aboutSchema', { path: Array(5).fill({ year: 2101, title: 'x', text: 'y' }) }, 'path.0.year'],
    ['skillsSchema', { groups: [] }, 'groups'],
    ['skillsSchema', { groups: [{ label: 'x', items: [] }] }, 'groups.0.items'],
    ['skillsSchema', { recognition: [] }, 'recognition'],
    ['skillsSchema', { recognition: [{ title: 'x' }] }, 'recognition.0.when'],
    ['skillsSchema', { recognition: [{ title: 'x', when: 'y', until: '2027-03' }] }, 'recognition.0.when'],
    ['skillsSchema', { recognition: [{ title: 'x', until: '2027-13' }] }, 'recognition.0.until'],
    ['skillsSchema', { recognition: [{ title: 'x', until: '2027-00' }] }, 'recognition.0.until'],
    ['skillsSchema', { recognition: [{ title: 'x', until: '2027-03-01' }] }, 'recognition.0.until'],
    ['skillsSchema', { recognition: [{ title: 'x', until: '12027-03' }] }, 'recognition.0.until'],
    ['writingSchema', { planned: [{ summary: 'x' }] }, 'planned.0.title'],
    ['contactSchema', { lines: ['one'] }, 'lines'],
    ['analyticsSchema', { measurementId: 'UA-1234' }, 'measurementId'],
    ['analyticsSchema', { measurementId: 'xG-AB12' }, 'measurementId'],
    ['analyticsSchema', { measurementId: 'G-ab12' }, 'measurementId'],
    ['analyticsSchema', { opinion: { ...valid.analyticsSchema.opinion, reasons: ['A'] } }, 'opinion.reasons'],
    ['analyticsSchema', { opinion: { ...valid.analyticsSchema.opinion, reasons: Array(6).fill('A') } }, 'opinion.reasons'],
    ['analyticsSchema', { opinion: { ...valid.analyticsSchema.opinion, reasons: ['A', 'x'.repeat(101)] } }, 'opinion.reasons.1'],
    ['postSchema', { description: 'x'.repeat(201) }, 'description'],
    ['postSchema', { date: 'soon' }, 'date'],
    ['postSchema', { date: '05/01/2030' }, 'date'],
    ['postSchema', { date: null }, 'date'],
    ['postSchema', { date: 0 }, 'date'],
    ['postSchema', { picture: '' }, 'picture'],
    ['postSchema', { kind: 'other' }, 'kind'],
  ])('%s refuses %j', (name, change, field) => {
    expect(complaint(name, change)).toBe(field);
  });

  it('allows the longest description, and every tone', () => {
    expect(complaint('siteSchema', { description: 'x'.repeat(200) })).toBeUndefined();
    expect(complaint('postSchema', { description: 'x'.repeat(200) })).toBeUndefined();
    for (const tone of ['light', 'dark', 'blue']) expect(complaint('workSchema', { tone })).toBeUndefined();
  });

  it('explains how to write when a certification ends', () => {
    const message = (item: object) => schemas.skillsSchema.safeParse({ ...valid.skillsSchema, recognition: [item] }).error?.issues[0]?.message;
    expect(message({ title: 'x', until: 'March' })).toBe('Write the last valid month as year-month, for example 2027-03');
    expect(message({ title: 'x' })).toBe('Write either "when" or "until"');
  });

  it('explains how to write a date', () => {
    const { error } = schemas.postSchema.safeParse({ ...valid.postSchema, date: null });
    expect(error?.issues[0]?.message).toBe('Write the date as year-month-day, for example 2026-12-27');
  });

  it('explains how to write a measurement ID, and does not need one', () => {
    const { error } = schemas.analyticsSchema.safeParse({ ...valid.analyticsSchema, measurementId: 'G-' });
    expect(error?.issues[0]?.message).toBe('Write the measurement ID as in Firebase, for example G-AB12CD34EF');
    expect(complaint('analyticsSchema', { measurementId: undefined })).toBeUndefined();
  });

  it('explains which kinds there are', () => {
    const { error } = schemas.postSchema.safeParse({ ...valid.postSchema, kind: undefined });
    expect(error?.issues[0]?.message).toBe('Write the kind as technical or personal');
  });

  it('treats a post as published and untagged unless told otherwise', () => {
    expect(schemas.postSchema.parse({ title: ' A ', description: 'B', date: new Date('2026-12-27'), kind: 'technical' })).toEqual({
      title: 'A', description: 'B', date: new Date('2026-12-27'), kind: 'technical', tags: [], draft: false,
    });
  });
});
