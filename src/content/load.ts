/** Reads the content files for pages and components. */
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { readingMinutes, visiblePosts } from '../lib/content/posts';

type Single = 'site' | 'story' | 'about' | 'skills' | 'writing' | 'contact';

export async function load<K extends Single>(name: K): Promise<CollectionEntry<K>['data']> {
  const entry = (await getEntry(name, name as string)) as CollectionEntry<K> | undefined;
  if (!entry) throw new Error(`src/content/${name}.yaml is missing`);
  return entry.data;
}

export const loadWork = async () =>
  (await getCollection('work')).map(({ data }) => data).sort((a, b) => a.order - b.order);

export const loadPosts = async () =>
  visiblePosts(await getCollection('blog'), import.meta.env.DEV || process.env.INCLUDE_DRAFTS === 'true');

export const minutes = (post: CollectionEntry<'blog'>) => readingMinutes(post.body ?? '');
