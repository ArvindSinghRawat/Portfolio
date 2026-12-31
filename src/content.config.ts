import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import type { ZodType } from 'astro/zod';
import * as schemas from './lib/content/schemas';

const base = './src/content';
/** One YAML file that fills one part of the site. */
const single = <S extends ZodType>(name: string, schema: S) =>
  defineCollection({ loader: glob({ base, pattern: `${name}.yaml` }), schema });

export const collections = {
  site: single('site', schemas.siteSchema),
  story: single('story', schemas.storySchema),
  about: single('about', schemas.aboutSchema),
  skills: single('skills', schemas.skillsSchema),
  writing: single('writing', schemas.writingSchema),
  contact: single('contact', schemas.contactSchema),
  analytics: single('analytics', schemas.analyticsSchema),
  work: defineCollection({ loader: glob({ base: `${base}/work`, pattern: '*.yaml' }), schema: schemas.workSchema }),
  blog: defineCollection({ loader: glob({ base: `${base}/blog`, pattern: ['*.{md,mdx}', '*/index.{md,mdx}'] }), schema: schemas.postSchema }),
};
