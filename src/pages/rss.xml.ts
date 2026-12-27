import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { load, loadPosts } from '../content/load';
import { withBase } from '../lib/site/address';

export const GET: APIRoute = async ({ site }) => {
  const { title, description } = await load('writing');
  const { name } = await load('site');
  return rss({
    title: `${title}, by ${name}`,
    description,
    site: new URL(import.meta.env.BASE_URL, site),
    items: (await loadPosts()).map(({ id, data }) => ({
      title: data.title,
      description: data.description,
      pubDate: data.date,
      link: withBase(`blog/${id}/`, import.meta.env.BASE_URL),
    })),
  });
};
