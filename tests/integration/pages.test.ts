import { describe, expect, it } from 'vitest';
import { about, contact, drafts, kindPages, published, site, skills, story, words, work, writing } from '../shared/content';
import { SLOW, SMALL_SCREEN } from '../../src/lib/site/light-version';
import { exists, files, open, pages, read, target, transferSize } from './site';

const PAGES = [
  'index.html', 'blog/index.html', '404.html',
  ...[...published.map((post) => `blog/${post.id}/`), ...kindPages(published)].map((page) => `${page}index.html`),
];

describe('every page', () => {
  it('is built', () => {
    expect(pages().sort()).toEqual([...PAGES].sort());
  });

  it.each(PAGES)('%s has only links that work', (page) => {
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

  it.each(PAGES)('%s has one main heading and no repeated ids', (page) => {
    const document = open(page);
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    const ids = [...document.querySelectorAll('[id]')].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('the home page', () => {
  const document = open('index.html');
  const text = words(document.body.textContent);

  it('shows the content from every YAML file', () => {
    const expected = [
      site.name, ...site.profiles.map((profile) => profile.label),
      story.introduction, story.invitation, ...story.steps.flatMap((step) => [step.title, step.text]),
      ...work.flatMap((item) => [
        item.title, item.role, item.result.headline, item.result.detail, item.context, item.decision, item.part, ...(item.outcome ? [item.outcome] : []),
      ]),
      about.heading, about.title, ...about.paragraphs, about.pathTitle,
      ...about.path.flatMap((step) => [String(step.year), step.title, step.text]),
      ...(about.quote?.published ? [about.quote.text, about.quote.source, ...(about.quote.link ? [about.quote.link.label] : [])] : []),
      skills.title, ...skills.groups.flatMap((group) => [group.label, group.items.join(', ')]),
      skills.recognitionTitle, ...skills.recognition.flatMap((item) => [item.title, item.when]),
      writing.title, ...writing.planned.map((post) => post.title), ...published.map((post) => post.title),
      contact.lines.join(' '), contact.note,
    ];
    expect(expected.length).toBeGreaterThan(40);
    const labels = [...document.querySelectorAll('.case dt')].map((element) => element.textContent);
    expect(labels).toEqual(work.flatMap((item) => ['Context', 'Decision', 'My part', ...(item.outcome ? ['Outcome'] : [])]));
    for (const sentence of expected) expect(text).toContain(words(sentence));
  });

  it('keeps the case studies in order', () => {
    const headings = [...document.querySelectorAll('.case h2')].map((element) => element.textContent);
    expect(headings).toEqual(work.map((item) => item.title));
  });

  it('links each case study to its post, once that is published', () => {
    const links = [...document.querySelectorAll('.case')].map((element) => element.querySelector('a')?.getAttribute('href')?.split('/').at(-2));
    expect(links).toEqual(work.map(({ post }) => (published.some(({ id }) => id === post) ? post : undefined)));
  });

  it('is complete without JavaScript: the light version is already in the page', () => {
    expect(document.documentElement.classList.contains('lite')).toBe(true);
    expect(document.querySelectorAll('.still text').length).toBe(25);
    expect(document.querySelector('#portrait')!.getAttribute('src')).toMatch(/arvind-small\.webp$/);
  });
});

describe('the script that chooses a version', () => {
  const script = open('index.html').querySelector('script:not([type]):not([src])')!.textContent;
  const run = (saved: string | null, { time = 300, small = false } = {}) => {
    const root = open('index.html').documentElement;
    const fetched: object[] = [];
    let fail = (_event: object): void => {};
    new Function('window', script)({
      localStorage: { getItem: () => saved }, navigator: {}, document: { documentElement: root, createElement: () => ({}), head: { append: (link: object) => fetched.push(link) } },
      addEventListener: (_type: string, listener: typeof fail) => (fail = listener),
      performance: { now: () => time },
      matchMedia: (query: string) => ({ matches: small && query === SMALL_SCREEN }),
    });
    return { classes: () => root.className, fail, fetched };
  };

  it('works on its own in the built page', () => {
    expect(run('off').classes()).toBe('');
    expect(run('on').classes()).toBe('lite');
  });

  it('fetches the font that the styles use, in the full version only', () => {
    const [{ href }] = run('off').fetched as [{ href: string }];
    expect(exists(target(href, 'index.html')!.file)).toBe(true);
    expect(read('index.html').split(href).length - 1).toBe(2);
    expect(run('on').fetched).toEqual([]);
  });

  it('keeps the light version for slow starts and very small screens', () => {
    expect(run(null).classes()).toBe('');
    expect(run(null, { time: SLOW.startMs + 1 }).classes()).toBe('lite');
    expect(run('off', { small: true }).classes()).toBe('lite');
  });

  it('returns to the light version when a script fails to load', () => {
    const page = run('off');
    page.fail({ target: { tagName: 'SCRIPT' } });
    expect(page.classes()).toBe('lite no-js');
  });
});

describe('styles', () => {
  const document = open('index.html');
  const styles = [...document.querySelectorAll('style')].map((style) => style.textContent).join('');

  it('work in browsers from 2022, which have no nesting or range queries', () => {
    expect(styles.length).toBeGreaterThan(5000);
    expect(styles).not.toContain('&');
    expect(styles).not.toMatch(/@media[^{]*[<>]/);
  });

  it('are inside every page, so nothing waits for a second file', () => {
    expect(files().filter((file) => file.endsWith('.css'))).toEqual([]);
    for (const page of PAGES) expect(open(page).querySelector('link[rel=stylesheet]'), page).toBeNull();
  });

  it('include rules for printing', () => {
    expect(styles).toContain('@media print');
  });
});

describe('publishing rules', () => {
  it('never publishes a draft', () => {
    for (const draft of drafts) {
      expect(files().filter((file) => file.includes(`blog/${draft.id}/`))).toEqual([]);
      for (const file of files().filter((name) => /\.(html|xml|txt)$/.test(name))) {
        expect(read(file), file).not.toContain(`/blog/${draft.id}/`);
      }
    }
  });

  // Addresses at example.com and the like are allowed, so that a post can show one in its code.
  it('contains no email address or phone number', () => {
    for (const file of files().filter((name) => /\.(html|xml|txt)$/.test(name))) {
      const text = open(file).documentElement.textContent;
      expect(text, file).not.toMatch(/[\w.]+@(?!example\.)[\w-]+\.\w+/);
      expect(text, file).not.toMatch(/(\+91|\b0)[\s-]?\d{5}[\s-]?\d{5}\b/);
    }
  });

  it('keeps the light version under 50 KB', () => {
    const document = open('index.html');
    const used = [...document.querySelectorAll('link[rel=icon], script[src], img[src]')]
      .map((element) => element.getAttribute('href') ?? element.getAttribute('src')!)
      .map((link) => target(link, 'index.html')!.file);
    expect(used.length).toBeGreaterThan(2);
    const total = ['index.html', ...used].reduce((sum, file) => sum + transferSize(file), 0);
    expect(total).toBeLessThan(50 * 1024);
  });
});
