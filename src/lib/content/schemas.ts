/** The shape of every content file. A mistake in a file stops the build and names the field. */
import { z } from 'astro/zod';
import { ARTWORK_NAMES } from '../iso/artwork';
import { KINDS } from './posts';

const text = z.string().trim().min(1);
const link = z.strictObject({ label: text, url: z.url({ protocol: /^https$/ }) });

export const siteSchema = z.strictObject({
  name: text,
  role: text,
  employer: text,
  location: text,
  title: text,
  description: text.max(200),
  topics: z.array(text).min(1),
  profiles: z.array(link).min(1),
});

export const storySchema = z.strictObject({
  introduction: text,
  invitation: text,
  drawing: text,
  /** One for each stage of the drawing after the first. */
  steps: z.array(z.strictObject({ title: text, text })).length(4),
});

export const workSchema = z.strictObject({
  order: z.int(),
  title: text,
  result: z.strictObject({ headline: text, detail: text }),
  role: text,
  artwork: z.enum(ARTWORK_NAMES),
  drawing: text,
  tone: z.enum(['light', 'dark', 'blue']),
  context: text,
  decision: text,
  part: text,
  /** Left out while the work is not finished. */
  outcome: text.optional(),
  /** The folder of the post that tells the full story. */
  post: text.optional(),
});

export const aboutSchema = z.strictObject({
  heading: text,
  title: text,
  portrait: text,
  paragraphs: z.array(text).min(1),
  quote: z.strictObject({ published: z.boolean(), text, source: text, link: link.optional() }).optional(),
  pathTitle: text,
  path: z.array(z.strictObject({ year: z.int().min(2000).max(2100), title: text, text })).length(5),
});

/** An award has `when`, in any words. A certification has `until`, the last month it is valid. */
const recognition = z
  .strictObject({
    title: text,
    when: text.optional(),
    until: z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/, 'Write the last valid month as year-month, for example 2027-03').optional(),
  })
  .refine((item) => (item.when === undefined) !== (item.until === undefined), { path: ['when'], error: 'Write either "when" or "until"' });

export const skillsSchema = z.strictObject({
  title: text,
  groups: z.array(z.strictObject({ label: text, items: z.array(text).min(1) })).min(1),
  recognitionTitle: text,
  recognition: z.array(recognition).min(1),
});

export const writingSchema = z.strictObject({
  title: text,
  description: text,
  planned: z.array(z.strictObject({ title: text, summary: text.optional() })),
  /** The row of links at the end of a post. `failed` is followed by the link. */
  share: z.strictObject({ title: text, copy: text, copied: text, failed: text }),
});

export const contactSchema = z.strictObject({ lines: z.array(text).length(2), note: text });

export const analyticsSchema = z.strictObject({
  /** Without one, nothing is counted and visitors are not asked. */
  measurementId: z.string().regex(/^G-[A-Z0-9]+$/, 'Write the measurement ID as in Firebase, for example G-AB12CD34EF').optional(),
  question: text,
  /** Shown instead on phones. */
  shortQuestion: text,
  allow: text,
  decline: text,
  change: text,
  /** Asked at the end of every post. */
  opinion: z.strictObject({
    question: text, yes: text, no: text, thanks: text,
    /** Asked when the answer is no. */
    why: text,
    /** Each goes to Google Analytics as it is written, which keeps 100 characters. */
    reasons: z.array(text.max(100)).min(2).max(5),
  }),
});

export const postSchema = z.strictObject({
  title: text,
  description: text.max(200),
  date: z.date({ error: 'Write the date as year-month-day, for example 2026-12-27' }),
  kind: z.enum(KINDS, { error: `Write the kind as ${KINDS.join(' or ')}` }),
  /** A file in the public folder, shown when the post's link is shared. */
  picture: text.optional(),
  tags: z.array(text).default([]),
  draft: z.boolean().default(false),
});

export type Site = z.infer<typeof siteSchema>;
export type Story = z.infer<typeof storySchema>;
export type About = z.infer<typeof aboutSchema>;
export type Writing = z.infer<typeof writingSchema>;
export type Contact = z.infer<typeof contactSchema>;
export type Work = z.infer<typeof workSchema>;
export type Skills = z.infer<typeof skillsSchema>;
export type Analytics = z.infer<typeof analyticsSchema>;
export type Post = z.infer<typeof postSchema>;
