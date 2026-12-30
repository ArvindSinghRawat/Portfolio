import { satteri } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import { diagramPlugin } from './src/lib/diagram/mermaid';
import { tablePlugin } from './src/lib/content/tables';
import { pagesAddress } from './src/lib/site/address';

// On GitHub, the address follows the repository's name. Elsewhere, use this one.
const { site, base } = pagesAddress(process.env.GITHUB_REPOSITORY ?? 'ArvindSinghRawat/Portfolio');

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  outDir: process.env.OUT_DIR ?? './dist',
  // The styles are small, so they travel inside each page and nothing waits for a second file.
  build: { inlineStylesheets: 'always' },
  integrations: [mdx(), sitemap()],
  // Styles are rewritten for browsers from 2022, which lack newer features such as nesting.
  vite: { build: { cssTarget: ['chrome100', 'edge100', 'firefox100', 'safari15'] } },
  // Phones get smaller copies of the pictures in posts.
  image: { layout: 'constrained', breakpoints: [400, 700, 1000, 1400] },
  markdown: {
    shikiConfig: { theme: 'github-dark-high-contrast' },
    syntaxHighlight: { type: 'shiki', excludeLangs: ['mermaid', 'math'] },
    processor: satteri({ hastPlugins: [diagramPlugin, tablePlugin] }),
  },
});
