import { describe, expect, it } from 'vitest';
import { kindPages, published, site, writing } from '../shared/content';
import { exists, HOME, open, read, target } from './site';

const POSTS = published.map((post) => `${HOME}blog/${post.id}/`);

const locations = (xml: string) => [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]!);

describe('files for search engines and language models', () => {
  it('robots.txt leads to a sitemap that lists every public page', () => {
    const sitemap = /^Sitemap: (.*)$/m.exec(read('robots.txt'))![1]!;
    const [part] = locations(read(target(sitemap, '')!.file));
    expect(locations(read(target(part!, '')!.file)).sort()).toEqual([HOME, `${HOME}blog/`, ...kindPages(published).map((page) => HOME + page), ...POSTS].sort());
  });

  it('llms.txt summarises the site with links that work', () => {
    const text = read('llms.txt');
    expect(text.startsWith(`# ${site.name}\n\n> ${site.description}\n`)).toBe(true);
    for (const post of POSTS) expect(text).toContain(`(${post})`);
    for (const title of ['Selected work', 'Skills', 'Certifications and awards', 'Writing', 'Profiles']) {
      expect(text).toContain(`\n## ${title}\n`);
    }
    for (const [, url] of text.matchAll(/\]\((.*?)\)/g)) {
      const found = target(url!, '');
      if (found) expect(exists(found.file), url).toBe(true);
    }
  });

  it('the feed lists every published post, and nothing else', () => {
    const feed = read('rss.xml');
    expect(feed).toContain(`<link>${HOME}</link>`);
    expect(feed.split('<item>').length - 1).toBe(POSTS.length);
    for (const post of POSTS) expect(feed).toContain(`<link>${post}</link>`);
  });
});

describe('the page head', () => {
  it.each([
    ['index.html', HOME, site.title, site.description],
    ['blog/index.html', `${HOME}blog/`, `${writing.title} | ${site.name}`, writing.description],
  ])('%s has a title, description, address and preview picture', (page, address, title, description) => {
    const document = open(page);
    const meta = (name: string) =>
      document.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute('content') ?? '';
    expect(document.title).toBe(title);
    expect(meta('og:title')).toBe(title);
    expect(meta('description')).toBe(description);
    expect(meta('og:description')).toBe(description);
    expect(document.querySelector('link[rel=canonical]')!.getAttribute('href')).toBe(address);
    expect(meta('og:url')).toBe(address);
    expect(exists(target(meta('og:image'), '')!.file)).toBe(true);
    expect(meta('robots')).toBe('');
  });

  it('keeps the page for missing addresses out of search results', () => {
    const document = open('404.html');
    expect(document.querySelector('meta[name=robots]')!.getAttribute('content')).toBe('noindex');
    expect(document.querySelector('link[rel=canonical]')).toBeNull();
  });

  it('describes the person to search engines', () => {
    const data = JSON.parse(open('index.html').querySelector('script[type="application/ld+json"]')!.textContent);
    const [person] = data['@graph'];
    expect(person).toMatchObject({ '@type': 'Person', name: site.name, jobTitle: site.role });
    expect(person.sameAs).toEqual(site.profiles.map((profile) => profile.url));
    expect(exists(target(person.image, '')!.file)).toBe(true);
  });
});
