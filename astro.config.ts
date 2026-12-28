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
  // Styles are rewritten for browsers from 2022, which lack newer features such as nesting.
  vite: { build: { cssTarget: ['chrome100', 'edge100', 'firefox100', 'safari15'] } },
  markdown: { shikiConfig: { theme: 'github-dark-high-contrast' } },
});
