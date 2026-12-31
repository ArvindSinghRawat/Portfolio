import { defineConfig } from '@playwright/test';

const PORT = 4329;
const screen = (width: number, height: number, touch = false) => ({
  viewport: { width, height },
  hasTouch: touch,
  isMobile: touch,
});

/** The site is built with drafts here, so that posts are tested before they are published. */
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${PORT}/Portfolio/`, trace: 'on-first-retry' },
  webServer: {
    command: `npx astro build && npx astro preview --ignore-lock --port ${PORT}`,
    url: `http://localhost:${PORT}/Portfolio/`,
    env: { INCLUDE_DRAFTS: 'true', MEASUREMENT_ID: 'G-TEST', OUT_DIR: './dist-e2e', GITHUB_REPOSITORY: 'ArvindSinghRawat/Portfolio' },
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'small phone', use: screen(360, 640, true) },
    { name: 'phone with browser bars', use: screen(390, 664, true) },
    { name: 'large phone', use: screen(430, 932, true) },
    { name: 'phone sideways', use: screen(844, 390, true) },
    { name: 'laptop at 200% zoom', use: screen(720, 450) },
    { name: 'tablet', use: screen(768, 1024, true) },
    { name: 'laptop', use: screen(1366, 768) },
    { name: 'desktop', use: screen(1920, 1080) },
    // Safari's engine, which every browser on an iPhone uses.
    { name: 'Safari phone', use: { ...screen(390, 664, true), browserName: 'webkit' } },
    { name: 'Safari laptop', use: { ...screen(1366, 768), browserName: 'webkit' } },
  ],
});
