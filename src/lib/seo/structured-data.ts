/** Descriptions of the person, site and posts that search engines can read. See https://schema.org. */
import type { Post, Site } from '../content/schemas';

const person = (site: Site, home: string) => ({
  '@type': 'Person',
  '@id': `${home}#person`,
  name: site.name,
  url: home,
  jobTitle: site.role,
  worksFor: { '@type': 'Organization', name: site.employer },
  knowsAbout: site.topics,
  sameAs: site.profiles.map((profile) => profile.url),
});

export const homeData = (site: Site, home: string, image: string) => ({
  '@context': 'https://schema.org',
  '@graph': [
    { ...person(site, home), image },
    { '@type': 'WebSite', '@id': `${home}#site`, name: site.title, url: home, inLanguage: 'en', publisher: { '@id': `${home}#person` } },
    { '@type': 'ProfilePage', url: home, mainEntity: { '@id': `${home}#person` } },
  ],
});

export const postData = (site: Site, home: string, post: Post, url: string) => ({
  '@context': 'https://schema.org',
  '@type': 'BlogPosting',
  headline: post.title,
  description: post.description,
  datePublished: post.date.toISOString(),
  keywords: post.tags,
  mainEntityOfPage: url,
  author: person(site, home),
});

/** JSON that is safe inside a script element. */
export const toScriptJson = (data: unknown): string => JSON.stringify(data).replace(/</g, '\\u003c');
