import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { Window } from 'happy-dom';
import { pagesAddress } from '../../src/lib/site/address';

const DIST = join(import.meta.dirname, '../../dist');
// The same rule as astro.config.ts, so the tests follow the repository if it is renamed.
export const { site: ORIGIN, base: BASE } = pagesAddress(process.env.GITHUB_REPOSITORY ?? 'ArvindSinghRawat/Portfolio');
export const HOME = ORIGIN + BASE;

export const read = (path: string): string => readFileSync(join(DIST, path), 'utf8');
export const files = (): string[] => (readdirSync(DIST, { recursive: true }) as string[]).filter((f) => /\.\w+$/.test(f));
export const pages = (): string[] => files().filter((file) => file.endsWith('.html'));

export function open(path: string) {
  const { document } = new Window({ url: HOME });
  document.write(read(path));
  return document;
}

/** The file that a link on the site points to, or undefined for links to other sites. */
export function target(href: string, from: string): { file: string; hash: string } | undefined {
  const url = new URL(href, HOME + from.replace(/index\.html$/, ''));
  if (url.origin !== ORIGIN) return undefined;
  const path = url.pathname.startsWith(BASE) ? url.pathname.slice(BASE.length) : `outside the site: ${url.pathname}`;
  return { file: path === '' || path.endsWith('/') ? `${path}index.html` : path, hash: url.hash.slice(1) };
}

export const exists = (file: string): boolean => existsSync(join(DIST, file));
export const transferSize = (file: string): number => {
  const bytes = readFileSync(join(DIST, file));
  return /\.(webp|woff2|png)$/.test(file) ? bytes.length : gzipSync(bytes).length;
};
