import { describe, expect, it } from 'vitest';
import { exists, files, open, pages, read, target, transferSize } from './site';

describe('every page', () => {
  it('is built', () => {
    expect(pages().sort()).toEqual(['404.html', 'blog/index.html', 'index.html']);
  });

  it.each(['index.html', 'blog/index.html', '404.html'])('%s has only links that work', (page) => {
    const document = open(page);
    const links = [
      ...[...document.querySelectorAll('a[href], link[href]')].map((element) => element.getAttribute('href')!),
      ...[...document.querySelectorAll('[src]')].map((element) => element.getAttribute('src')!),
      ...[...document.querySelectorAll('[data-full]')].map((element) => element.getAttribute('data-full')!),
    ];
    expect(links.length).toBeGreaterThan(5);
    for (const link of links) {
      const found = target(link, page);
      if (!found) continue;
      expect(exists(found.file), link).toBe(true);
      if (found.hash) expect(open(found.file).getElementById(found.hash), link).not.toBeNull();
    }
  });

  it.each(['index.html', 'blog/index.html', '404.html'])('%s has one main heading and no repeated ids', (page) => {
    const document = open(page);
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    const ids = [...document.querySelectorAll('[id]')].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('the home page', () => {
  const document = open('index.html');
  const text = document.body.textContent.replace(/\s+/g, ' ');

  it('shows the content from every YAML file', () => {
    for (const words of [
      'with six years in backend systems', 'Find the seams', 'Observability, built from the ground up',
      'One pull request, not 15+', 'A retail monolith, taken apart', 'architect since June 2026',
      'PostgreSQL, MySQL, Redis, Cassandra', 'Google Cloud Associate Cloud Engineer',
      'Getting five teams to adopt OpenTelemetry', 'LinkedIn',
    ]) {
      expect(text).toContain(words);
    }
  });

  it('keeps the case studies in order', () => {
    const headings = [...document.querySelectorAll('.case h2')].map((element) => element.textContent);
    expect(headings).toEqual([
      'Observability, built from the ground up', 'One shared base for every service', 'A retail monolith, taken apart',
    ]);
  });

  it('is complete without JavaScript: the light version is already in the page', () => {
    expect(document.documentElement.classList.contains('lite')).toBe(true);
    expect(document.querySelectorAll('.still text').length).toBe(25);
    expect(document.querySelector('#portrait')!.getAttribute('src')).toMatch(/arvind-small\.webp$/);
  });
});

describe('the script that chooses a version', () => {
  const script = open('index.html').querySelector('script:not([type]):not([src])')!.textContent;
  const run = (saved: string) => {
    const root = open('index.html').documentElement;
    new Function('window', script)({
      localStorage: { getItem: () => saved }, navigator: {}, document: { documentElement: root },
    });
    return root.className;
  };

  it('works on its own in the built page', () => {
    expect(run('off')).toBe('');
    expect(run('on')).toBe('lite');
  });
});

describe('publishing rules', () => {
  it('never publishes a draft', () => {
    expect(files().some((file) => file.includes('a-queue-is-a-promise'))).toBe(false);
    for (const file of files().filter((name) => /\.(html|xml|txt)$/.test(name))) {
      expect(read(file), file).not.toContain('A queue is a promise');
    }
  });

  it('contains no email address or phone number', () => {
    for (const file of files().filter((name) => /\.(html|xml|txt)$/.test(name))) {
      const words = open(file).documentElement.textContent;
      expect(words, file).not.toMatch(/[\w.]+@[\w-]+\.\w+/);
      expect(words, file).not.toMatch(/(\+91|\b0)[\s-]?\d{5}[\s-]?\d{5}\b/);
    }
  });

  it('keeps the light version under 50 KB', () => {
    const document = open('index.html');
    const used = [...document.querySelectorAll('link[rel=stylesheet], link[rel=icon], script[src], img[src]')]
      .map((element) => element.getAttribute('href') ?? element.getAttribute('src')!)
      .map((link) => target(link, 'index.html')!.file);
    expect(used.length).toBeGreaterThan(3);
    const total = ['index.html', ...used].reduce((sum, file) => sum + transferSize(file), 0);
    expect(total).toBeLessThan(50 * 1024);
  });
});
