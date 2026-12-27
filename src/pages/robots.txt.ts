import type { APIRoute } from 'astro';
import { robotsTxt } from '../lib/seo/robots';
import { withBase } from '../lib/site/address';

export const GET: APIRoute = ({ site }) =>
  new Response(robotsTxt(new URL(withBase('sitemap-index.xml', import.meta.env.BASE_URL), site).href));
