/** Reads the content files for pages and components. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { currentRecognition } from '../lib/content/recognition';
import { readingMinutes, visiblePosts } from '../lib/content/posts';

type Single = 'site' | 'story' | 'about' | 'skills' | 'writing' | 'contact' | 'analytics';

export async function load<K extends Single>(name: K): Promise<CollectionEntry<K>['data']> {
  const entry = (await getEntry(name, name as string)) as CollectionEntry<K> | undefined;
  if (!entry) throw new Error(`src/content/${name}.yaml is missing`);
  return entry.data;
}

export const loadWork = async () =>
  (await getCollection('work')).map(({ id, data }) => ({ id, ...data })).sort((a, b) => a.order - b.order);

/** The skills, without certifications that have expired by the time the site is built. */
export async function loadSkills() {
  const skills = await load('skills');
  return { ...skills, recognition: currentRecognition(skills.recognition, new Date()) };
}

/** Where visits are counted, if anywhere. The browser tests set their own, and `npm run dev` counts nothing. */
export async function measurementId(): Promise<string | undefined> {
  if (import.meta.env.DEV) return undefined;
  return process.env.MEASUREMENT_ID ?? (await load('analytics')).measurementId;
}

export const loadPosts = async () =>
  visiblePosts(await getCollection('blog'), import.meta.env.DEV || process.env.INCLUDE_DRAFTS === 'true');

/** Whether a post that a case study names can be linked to. A draft cannot, and a wrong name stops the build. */
export async function isPublished(id: string): Promise<boolean> {
  if (!(await getCollection('blog')).some((post) => post.id === id)) throw new Error(`A case study names the post "${id}", but src/content/blog/${id} does not exist.`);
  return (await loadPosts()).some((post) => post.id === id);
}

export const minutes = (post: CollectionEntry<'blog'>) => readingMinutes(post.body ?? '');

/** The post's own preview picture, if it names one. A name with no file stops the build. */
export function picture(post: CollectionEntry<'blog'>): string | undefined {
  const file = post.data.picture;
  if (file && !existsSync(join(process.cwd(), 'public', file))) {
    throw new Error(`The post "${post.id}" names the picture "${file}", but public/${file} does not exist.`);
  }
  return file;
}
