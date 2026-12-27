import { describe, expect, it } from 'vitest';
import { exists, HOME, open, read, target } from './site';

const locations = (xml: string) => [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]!);

describe('files for search engines and language models', () => {
  it('robots.txt leads to a sitemap that lists every public page', () => {
    const sitemap = /^Sitemap: (.*)$/m.exec(read('robots.txt'))![1]!;
    const [part] = locations(read(target(sitemap, '')!.file));
    expect(locations(read(target(part!, '')!.file)).sort()).toEqual([HOME, `${HOME}blog/`]);
  });

  it('llms.txt summarises the site with links that work', () => {
    const text = read('llms.txt');
    expect(text).toMatch(/^# Arvind Singh Rawat\n\n> Technical Architect at HashedIn by Deloitte\./);
    for (const title of ['Selected work', 'Skills', 'Certifications and awards', 'Writing', 'Profiles']) {
      expect(text).toContain(`\n## ${title}\n`);
    }
    for (const [, url] of text.matchAll(/\]\((.*?)\)/g)) {
      const found = target(url!, '');
      if (found) expect(exists(found.file), url).toBe(true);
    }
  });

  it('the feed is valid and empty until the first post', () => {
    const feed = read('rss.xml');
    expect(feed).toContain(`<link>${HOME}</link>`);
    expect(feed).not.toContain('<item>');
  });
});

describe('the page head', () => {
  it.each([
    ['index.html', HOME],
    ['blog/index.html', `${HOME}blog/`],
  ])('%s has a title, description, address and preview picture', (page, address) => {
    const document = open(page);
    const meta = (name: string) =>
      document.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute('content') ?? '';
    expect(document.title.length).toBeGreaterThan(10);
    expect(document.title.length).toBeLessThanOrEqual(65);
    expect(meta('description').length).toBeGreaterThan(40);
    expect(meta('og:description')).toBe(meta('description'));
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
    expect(person).toMatchObject({ '@type': 'Person', name: 'Arvind Singh Rawat', jobTitle: 'Technical Architect' });
    expect(person.sameAs).toContain('https://github.com/ArvindSinghRawat');
    expect(exists(target(person.image, '')!.file)).toBe(true);
  });
});
