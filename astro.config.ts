import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import { pagesAddress } from './src/lib/site/address';

// On GitHub, the address follows the repository's name. Elsewhere, use this one.
const { site, base } = pagesAddress(process.env.GITHUB_REPOSITORY ?? 'ArvindSinghRawat/Portfolio');

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  outDir: process.env.OUT_DIR ?? './dist',
  integrations: [mdx(), sitemap()],
  markdown: { shikiConfig: { theme: 'github-dark-high-contrast' } },
});
