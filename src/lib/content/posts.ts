/** Rules for which posts are shown, and in what order. */

interface PostLike {
  readonly data: { readonly draft: boolean; readonly date: Date };
}

export const visiblePosts = <T extends PostLike>(posts: readonly T[], includeDrafts: boolean): T[] =>
  posts
    .filter((post) => includeDrafts || !post.data.draft)
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

const WORDS_PER_MINUTE = 230;

/** Whole minutes, and never less than one. Code blocks and tags are not counted. */
export function readingMinutes(source: string): number {
  const words = source
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return Math.max(1, Math.round((words?.length ?? 0) / WORDS_PER_MINUTE));
}

export const formatDate = (date: Date): string =>
  date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
