import { describe, expect, it } from 'vitest';
import type { Post, Site, Skills, Work } from '../../../src/lib/content/schemas';
import { llmsTxt } from '../../../src/lib/seo/llms';
import { robotsTxt } from '../../../src/lib/seo/robots';
import { homeData, postData, toScriptJson } from '../../../src/lib/seo/structured-data';

const site: Site = {
  name: 'Ada', role: 'Architect', employer: 'Acme', location: 'Pune', title: 'Ada, Architect', description: 'Builds things.',
  topics: ['Java', 'Kafka'],
  profiles: [{ label: 'GitHub', url: 'https://example.com/ada' }, { label: 'LinkedIn', url: 'https://example.com/in' }],
};
const work = { title: 'Moved a system', result: { headline: 'Faster', detail: '-' }, context: 'It was slow.', decision: 'We split it.', outcome: 'Now it is fast.' } as Work;
const skills: Skills = {
  title: '-', groups: [{ label: 'Cloud', items: ['AWS', 'GCP'] }, { label: 'Data', items: ['Redis'] }],
  recognitionTitle: '-', recognition: [{ title: 'Prize', when: '2021' }, { title: 'Award', when: '2022' }],
};
const post: Post = { title: 'Queues', description: 'On queues.', date: new Date('2026-12-27'), kind: 'technical', tags: ['Java'], draft: false };
const home = 'https://example.com/';

it('robots.txt welcomes every crawler and names the sitemap', () => {
  expect(robotsTxt('https://example.com/sitemap.xml')).toBe(
    'User-agent: *\nAllow: /\n\nSitemap: https://example.com/sitemap.xml\n',
  );
});

it('llms.txt follows the llmstxt.org layout', () => {
  const text = llmsTxt({
    site, work: [work, { ...work, title: 'Second' }], skills, home, blog: `${home}blog/`,
    posts: [{ title: 'Queues', description: 'On queues.', url: `${home}blog/queues/` }],
  });
  expect(text).toMatchInlineSnapshot(`
    "# Ada

    > Builds things.

    Architect at Acme, based in Pune.

    ## Selected work

    - [Moved a system](https://example.com/#work): Faster. It was slow. We split it. Now it is fast.
    - [Second](https://example.com/#work): Faster. It was slow. We split it. Now it is fast.

    ## Skills

    - Cloud: AWS, GCP
    - Data: Redis

    ## Certifications and awards

    - Prize (2021)
    - Award (2022)

    ## Writing

    - [All posts](https://example.com/blog/)
    - [Queues](https://example.com/blog/queues/): On queues.

    ## Profiles

    - [GitHub](https://example.com/ada)
    - [LinkedIn](https://example.com/in)
    "
  `);
});

describe('structured data', () => {
  it('describes the person, the site and the page', () => {
    expect(homeData(site, home, `${home}photo.webp`)).toMatchInlineSnapshot(`
      {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@id": "https://example.com/#person",
            "@type": "Person",
            "image": "https://example.com/photo.webp",
            "jobTitle": "Architect",
            "knowsAbout": [
              "Java",
              "Kafka",
            ],
            "name": "Ada",
            "sameAs": [
              "https://example.com/ada",
              "https://example.com/in",
            ],
            "url": "https://example.com/",
            "worksFor": {
              "@type": "Organization",
              "name": "Acme",
            },
          },
          {
            "@id": "https://example.com/#site",
            "@type": "WebSite",
            "inLanguage": "en",
            "name": "Ada, Architect",
            "publisher": {
              "@id": "https://example.com/#person",
            },
            "url": "https://example.com/",
          },
          {
            "@type": "ProfilePage",
            "mainEntity": {
              "@id": "https://example.com/#person",
            },
            "url": "https://example.com/",
          },
        ],
      }
    `);
  });

  it('describes a post and its author', () => {
    expect(postData(site, home, post, `${home}blog/queues/`)).toMatchInlineSnapshot(`
      {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        "author": {
          "@id": "https://example.com/#person",
          "@type": "Person",
          "jobTitle": "Architect",
          "knowsAbout": [
            "Java",
            "Kafka",
          ],
          "name": "Ada",
          "sameAs": [
            "https://example.com/ada",
            "https://example.com/in",
          ],
          "url": "https://example.com/",
          "worksFor": {
            "@type": "Organization",
            "name": "Acme",
          },
        },
        "datePublished": "2026-12-27T00:00:00.000Z",
        "description": "On queues.",
        "headline": "Queues",
        "keywords": [
          "Java",
        ],
        "mainEntityOfPage": "https://example.com/blog/queues/",
      }
    `);
  });

  it('cannot close the script element early', () => {
    expect(toScriptJson({ a: '</script><b>' })).toBe('{"a":"\\u003c/script>\\u003cb>"}');
  });
});
