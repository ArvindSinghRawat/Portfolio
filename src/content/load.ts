/** Reads the content files for pages and components. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { readingMinutes, visiblePosts } from '../lib/content/posts';

type Single = 'site' | 'story' | 'about' | 'skills' | 'writing' | 'contact' | 'analytics';

export async function load<K extends Single>(name: K): Promise<CollectionEntry<K>['data']> {
  const entry = (await getEntry(name, name as string)) as CollectionEntry<K> | undefined;
  if (!entry) throw new Error(`src/content/${name}.yaml is missing`);
  return entry.data;
}

export const loadWork = async () =>
  (await getCollection('work')).map(({ id, data }) => ({ id, ...data })).sort((a, b) => a.order - b.order);

/** Where visits are counted, if anywhere. The browser tests set their own, and `npm run dev` counts nothing. */
export async function measurementId(): Promise<string | undefined> {
  if (import.meta.env.DEV) return undefined;
  return process.env.MEASUREMENT_ID ?? (await load('analytics')).measurementId;
}

export const loadPosts = async () =>
  visiblePosts(await getCollection('blog'), import.meta.env.DEV || process.env.INCLUDE_DRAFTS === 'true');

export const minutes = (post: CollectionEntry<'blog'>) => readingMinutes(post.body ?? '');

/** The post's own preview picture, if it names one. A name with no file stops the build. */
export function picture(post: CollectionEntry<'blog'>): string | undefined {
  const file = post.data.picture;
  if (file && !existsSync(join(process.cwd(), 'public', file))) {
    throw new Error(`The post "${post.id}" names the picture "${file}", but public/${file} does not exist.`);
  }
  return file;
}
