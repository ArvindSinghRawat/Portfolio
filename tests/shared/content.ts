/**
 * Reads the site's content files, so that tests expect what the files say. Rewording the site
 * or adding a post must never fail a test.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { currentRecognition } from '../../src/lib/content/recognition';
import { kindsToFilter } from '../../src/lib/content/posts';
import type { About, Analytics, Contact, Post, Site, Skills, Story, Work, Writing } from '../../src/lib/content/schemas';

const DIR = join(process.cwd(), 'src/content');
const read = (file: string): string => readFileSync(join(DIR, file), 'utf8');
const yaml = <T>(file: string): T => parse(read(file)) as T;

export const site = yaml<Site>('site.yaml');
export const story = yaml<Story>('story.yaml');
export const about = yaml<About>('about.yaml');
const allSkills = yaml<Skills>('skills.yaml');
/** Without the certifications that have expired, as on the site. */
export const skills = { ...allSkills, recognition: currentRecognition(allSkills.recognition, new Date()) };
export const writing = yaml<Writing>('writing.yaml');
export const analytics = yaml<Analytics>('analytics.yaml');
export const contact = yaml<Contact>('contact.yaml');

export const work = readdirSync(join(DIR, 'work'))
  .filter((file) => file.endsWith('.yaml'))
  .map((file) => yaml<Work>(`work/${file}`))
  .sort((a, b) => a.order - b.order);

export interface PostFile {
  /** The last part of the post's address. */
  id: string;
  title: string;
  description: string;
  draft: boolean;
  kind: Post['kind'];
  /** Whether the text shows a picture that is beside it. */
  picture: boolean;
}

/** Every post file, drafts included. */
export const posts = readdirSync(join(DIR, 'blog'))
  .flatMap((name) => (/\.mdx?$/.test(name) ? [name] : readdirSync(join(DIR, 'blog', name)).filter((file) => /^index\.mdx?$/.test(file)).map((file) => `${name}/${file}`)))
  .map((file): PostFile => {
    const text = read(`blog/${file}`);
    const front = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
    const { title, description, kind, draft = false } = parse(front) as Omit<PostFile, 'id' | 'picture'>;
    return { id: file.replace(/(\/index)?\.mdx?$/, ''), title, description, kind, draft, picture: /!\[[^\]]*\]\(\.\//.test(text) };
  });

export const published = posts.filter((post) => !post.draft);
export const drafts = posts.filter((post) => post.draft);

/** Pages that show one kind of post. */
export const kindPages = (from: readonly PostFile[]): string[] =>
  kindsToFilter(from.map((data) => ({ data }))).map((kind) => `blog/kind/${kind}/`);

/** Text as a browser shows it: every run of white space becomes one space. */
export const words = (text: string): string => text.replace(/\s+/g, ' ').trim();
