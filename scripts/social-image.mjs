/** Draws public/social.png, the picture shown when the site is shared. Run it again after changing the opening. */
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://localhost:4321/Portfolio/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
await page.goto(url, { waitUntil: 'networkidle' });
await page.locator('#scene text').first().waitFor();
await page.addStyleTag({ content: 'header nav, .version-switch, .opening p .only-full, #story-progress { display: none !important }' });
await page.waitForTimeout(500);
await page.screenshot({ path: 'public/social.png' });
await browser.close();
