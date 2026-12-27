import { expect, test } from '@playwright/test';
import { watchRequests, sceneReady, scrollPage, visit } from './helpers';

test('one request travels down the page and arrives', async ({ page }) => {
  const errors = await visit(page);
  await sceneReady(page);
  const request = page.locator('#request');
  await expect(request).toBeHidden();
  await page.locator('#work').evaluate((work) => window.scrollTo(0, work.getBoundingClientRect().top + scrollY));
  await expect(request).toBeVisible();
  await scrollPage(page, 1e6);
  await expect(async () => {
    const cube = (await request.boundingBox())!;
    const building = (await page.locator('#arrival').boundingBox())!;
    expect(cube.x + cube.width / 2).toBeGreaterThan(building.x);
    expect(cube.x + cube.width / 2).toBeLessThan(building.x + building.width);
    expect(cube.y + cube.height / 2).toBeGreaterThan(building.y);
    expect(cube.y + cube.height / 2).toBeLessThan(building.y + building.height);
  }).toPass();
  expect(errors).toEqual([]);
});

test('the drawing rests when the reader stops', async ({ page }) => {
  await visit(page);
  await sceneReady(page);
  await page.waitForTimeout(5000);
  const changes = await page.evaluate(async () => {
    let count = 0;
    new MutationObserver((list) => (count += list.length)).observe(document.querySelector('#scene')!, { childList: true });
    await new Promise((done) => setTimeout(done, 700));
    return count;
  });
  expect(changes).toBe(0);
});

test('the light version can be switched on, and stays on', async ({ page }) => {
  await visit(page);
  await page.getByRole('button', { name: 'Use the light version' }).first().click();
  await expect(page.locator('#scene')).toBeHidden();
  await expect(page.locator('.still').first()).toBeVisible();
  const requests = watchRequests(page);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveClass(/lite/);
  expect(requests.filter((url) => /hero|arvind\.webp/.test(url))).toEqual([]);
  // Chromium can fetch the font ahead by itself, because the full version used it a moment ago.
  // So check here that the page does not load it. The next test checks a first visit's requests.
  expect(await page.evaluate(() => [...document.fonts].map((face) => face.status))).not.toContain('loaded');
  await expect(page.getByText('Scroll to take this monolith apart')).toBeHidden();
  await page.getByRole('button', { name: 'Use the full version' }).first().click();
  await sceneReady(page);
});

test('a visitor who saves data gets the light version, without the large files', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' } }),
  );
  const requests = watchRequests(page);
  await visit(page);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('html')).toHaveClass(/lite/);
  await expect(page.locator('#scene')).toBeHidden();
  expect(requests.length).toBeGreaterThan(3);
  expect(requests.filter((url) => /woff2|hero|arvind\.webp/.test(url))).toEqual([]);
});

test('screen readers can reach every caption', async ({ page }) => {
  await visit(page);
  for (const name of ['Find the seams', 'Give each part its own ground', 'Connect only what must talk', 'Then let one fail']) {
    await expect(page.getByRole('heading', { name })).toHaveCount(1);
  }
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('nothing moves on its own', async ({ page }) => {
    await visit(page);
    await sceneReady(page);
    const before = await page.locator('#scene').innerHTML();
    await page.waitForTimeout(400);
    expect(await page.locator('#scene').innerHTML()).toBe(before);
    await scrollPage(page, 1e6);
    await expect(page.locator('#request')).toBeHidden();
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the whole page can still be read', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('.still')).toHaveCount(5);
    for (const still of await page.locator('.still').all()) await expect(still).toBeVisible();
    await expect(page.locator('#portrait')).toBeVisible();
    await expect(page.getByText('Then let one fail')).toBeVisible();
    await expect(page.locator('.version-switch').first()).toBeHidden();
  });
});

test('the keyboard reaches the content first', async ({ page, hasTouch }) => {
  test.skip(!!hasTouch, 'Needs a keyboard');
  await visit(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to the content' })).toBeInViewport();
});

test('a post can be opened and read', async ({ page }) => {
  await visit(page, 'blog/');
  await page.getByRole('link', { name: /A queue is a promise/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A queue is a promise, not a buffer');
  await expect(page.getByRole('img', { name: /Events waiting/ })).toBeVisible();
  await expect(page.locator('pre')).toContainText('insertIfAbsent');
  await page.getByRole('link', { name: 'All writing', exact: true }).click();
  await expect(page).toHaveURL(/\/blog\/$/);
});
