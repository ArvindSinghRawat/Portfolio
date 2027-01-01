import type { APIRoute } from 'astro';
import { load, loadPosts, loadSkills, loadWork } from '../content/load';
import { llmsTxt } from '../lib/seo/llms';
import { withBase } from '../lib/site/address';

export const GET: APIRoute = async ({ site: origin }) => {
  const absolute = (path: string) => new URL(withBase(path, import.meta.env.BASE_URL), origin).href;
  const posts = (await loadPosts()).map(({ id, data }) => ({ ...data, url: absolute(`blog/${id}/`) }));
  return new Response(
    llmsTxt({
      site: await load('site'),
      work: await loadWork(),
      skills: await loadSkills(),
      posts,
      home: absolute(''),
      blog: absolute('blog/'),
    }),
  );
};
