/** Rules for which posts are shown, and in what order. */

export const KINDS = ['technical', 'personal'] as const;
export type Kind = (typeof KINDS)[number];

export const kindLabel = (kind: Kind): string => (kind === 'technical' ? 'Technical' : 'Personal');

interface PostLike {
  readonly data: { readonly draft: boolean; readonly date: Date };
}

export const visiblePosts = <T extends PostLike>(posts: readonly T[], includeDrafts: boolean): T[] =>
  posts
    .filter((post) => includeDrafts || !post.data.draft)
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

/** The kinds a visitor can choose between. None until there are posts of both, as there is nothing to filter. */
export function kindsToFilter(posts: readonly { readonly data: { readonly kind: Kind } }[]): readonly Kind[] {
  return KINDS.every((kind) => posts.some((post) => post.data.kind === kind)) ? KINDS : [];
}

/** The posts written just before and just after one, in a list with the newest first. */
export function neighbours<T extends { readonly id: string }>(posts: readonly T[], id: string): { previous?: T; next?: T } {
  const index = posts.findIndex((post) => post.id === id);
  return { previous: posts[index + 1], next: posts[index - 1] };
}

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
  date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
