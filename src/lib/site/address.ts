/** Works out the public address of the site on GitHub Pages. */

export interface Address {
  readonly site: string;
  readonly base: string;
}

/**
 * A repository named `<owner>.github.io` is served from the root of that domain. Any other
 * repository is served from a folder with the repository's name.
 */
export function pagesAddress(repository: string): Address {
  const [owner = '', name = ''] = repository.split('/');
  const host = `${owner.toLowerCase()}.github.io`;
  return { site: `https://${host}`, base: name.toLowerCase() === host ? '/' : `/${name}/` };
}

/** Joins a path to the base folder without doubling slashes. */
export const withBase = (path: string, base: string): string =>
  `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
