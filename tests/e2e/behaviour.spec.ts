import { expect, test, type Page } from '@playwright/test';
import { kindPages, posts, story } from '../shared/content';
import { overflow, watchRequests, sceneReady, scrollPage, visit } from './helpers';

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
  await expect(page.getByText(story.invitation)).toBeHidden();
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
  // The page's own script, and the small one that lets visitors change their analytics choice.
  expect(requests.filter((url) => /astro_type_script/.test(url))).toHaveLength(2);
  expect(requests.filter((url) => /woff2|hero|arvind\.webp/.test(url))).toEqual([]);
});

test('screen readers can reach every caption', async ({ page }) => {
  await visit(page);
  await expect(page.locator('#story').getByRole('heading', { level: 2 })).toHaveText(story.steps.map((step) => step.title));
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
    for (const caption of await page.locator('.caption h2').all()) await expect(caption).toBeVisible();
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
  const [post] = posts;
  test.skip(!post, 'There are no posts yet');
  await visit(page, 'blog/');
  await page.getByRole('link', { name: post!.title }).first().click();
  await expect(page).toHaveURL(new RegExp(`/blog/${post!.id}/$`));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(post!.title);
  // Link previews get the post's date, and a picture that exists.
  const meta = (name: string) => page.locator(`meta[property="${name}"]`).getAttribute('content');
  expect(new Date((await meta('article:published_time'))!).getFullYear()).toBeGreaterThan(2020);
  expect((await page.request.get((await meta('og:image'))!.replace(/^https:\/\/[^/]+/, ''))).ok()).toBe(true);
  await page.getByRole('link', { name: 'All writing', exact: true }).click();
  await expect(page).toHaveURL(/\/blog\/$/);
});

test('visitors can show one kind of post, and go back to all', async ({ page }) => {
  test.skip(kindPages(posts).length === 0, 'There are not yet posts of both kinds');
  await visit(page, 'blog/');
  const kinds = page.getByRole('navigation', { name: 'Kind of post' });
  await kinds.getByRole('link', { name: 'Personal' }).click();
  await expect(page).toHaveURL(/\/blog\/kind\/personal\/$/);
  await expect(kinds.getByRole('link', { name: 'Personal' })).toHaveAttribute('aria-current', 'page');
  for (const post of posts) {
    await expect(page.getByRole('heading', { name: post.title })).toHaveCount(post.kind === 'personal' ? 1 : 0);
  }
  await kinds.getByRole('link', { name: 'All' }).click();
  for (const post of posts) await expect(page.getByRole('heading', { name: post.title })).toHaveCount(1);
});

test('posts lead to the one before and the one after', async ({ page }) => {
  test.skip(posts.length < 2, 'There is only one post');
  await visit(page, 'blog/');
  await page.locator('a.lead').click();
  const newest = await page.getByRole('heading', { level: 1 }).textContent();
  const more = page.getByRole('navigation', { name: 'More posts' });
  await expect(more.getByRole('link', { name: /^Next/ })).toHaveCount(0);
  await more.getByRole('link', { name: /^Previous/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(newest!);
  await more.getByRole('link', { name: /^Next/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(newest!);
});

test('a picture beside a post is shown whole, from a smaller copy', async ({ page }) => {
  const post = posts.find((candidate) => candidate.picture);
  test.skip(!post, 'There is no post with a picture yet');
  await visit(page, `blog/${post!.id}/`);
  const picture = page.locator('article img').first();
  await picture.scrollIntoViewIfNeeded();
  await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const { shown, real, file } = await picture.evaluate((image: HTMLImageElement) => ({
    shown: image.clientWidth / image.clientHeight,
    real: Number(image.getAttribute('width')) / Number(image.getAttribute('height')),
    file: image.currentSrc,
  }));
  expect(shown).toBeCloseTo(real, 1);
  expect(file).toMatch(/\.webp$/);
});

test('a post can show a drawing, a diagram and highlighted code', async ({ page }) => {
  const sample = 'getting-five-teams-to-adopt-distributed-tracing';
  test.skip(!posts.some((post) => post.id === sample), 'The post has been removed');
  await visit(page, `blog/${sample}/`);
  await expect(page.locator('figure:not(.diagram) svg[role=img]')).toBeVisible();
  await expect(page.locator('pre span[style]').first()).toBeVisible();
  await expect(page.locator('.diagram svg[role=img]')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Tags' }).getByRole('listitem').first()).toBeVisible();
});

/** Stops one of the page's scripts from arriving, as a dropped connection would. */
async function block(page: Page, script: RegExp): Promise<() => number> {
  let blocked = 0;
  await page.route(script, (route) => {
    blocked += 1;
    return route.abort();
  });
  return () => blocked;
}

test('if the animation fails to load, visitors get the light version', async ({ page }) => {
  const blocked = await block(page, /\/hero\.[^/]*\.js$/);
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/lite/);
  expect(blocked()).toBe(1);
  for (const still of await page.locator('.still').all()) await expect(still).toBeVisible();

  await page.unrouteAll();
  await page.getByRole('button', { name: 'Use the full version' }).first().click();
  await sceneReady(page);
});

test('if the page script fails to load, visitors get the light version', async ({ page }) => {
  const blocked = await block(page, /\/index\.astro_astro_type_script[^/]*\.js$/);
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/lite/);
  expect(blocked()).toBe(1);
  for (const still of await page.locator('.still').all()) await expect(still).toBeVisible();
  for (const caption of await page.locator('.caption h2').all()) await expect(caption).toBeVisible();
  await expect(page.locator('.version-switch').first()).toBeHidden();
});

test('switching to the light version and back redraws the opening', async ({ page }) => {
  await visit(page);
  await sceneReady(page);
  await scrollPage(page, 1e6);
  await page.getByRole('button', { name: 'Use the light version' }).last().click();
  await page.getByRole('button', { name: 'Use the full version' }).last().click();
  // Back at the end of the story, only the last caption may show.
  const end = await page.locator('#story').evaluate((story) => story.clientHeight - innerHeight);
  await scrollPage(page, end);
  await expect(page.locator('.caption').last()).toHaveCSS('opacity', '1');
  await expect(page.locator('.caption.opening')).toHaveCSS('opacity', '0');
});

test('a slow first load gets the light version', async ({ page }) => {
  await page.addInitScript(() => (performance.now = () => 9000));
  await visit(page);
  await expect(page.locator('html')).toHaveClass(/lite/);
  await expect(page.locator('.still').first()).toBeVisible();
});

test.describe('on a very small screen', () => {
  // A 1280 by 1024 screen at 400% zoom.
  test.use({ viewport: { width: 320, height: 256 } });
  test('all of the text can be reached by scrolling', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('light-version', 'off'));
    await visit(page);
    await expect(page.locator('html')).toHaveClass(/lite/);
    expect(await overflow(page)).toBe(0);
    await expect(page.locator('#story')).toHaveCSS('position', 'relative');
    await expect(page.locator('.stage')).toHaveCSS('position', 'static');
    const name = (await page.locator('h1').boundingBox())!;
    expect(name.y).toBeGreaterThanOrEqual(60);
    for (const caption of await page.locator('.caption p').all()) {
      await caption.scrollIntoViewIfNeeded();
      await expect(caption).toBeInViewport({ ratio: 1 });
    }
  });
});

test('zooming in until the screen is very small changes to the light version', async ({ page }) => {
  await visit(page);
  await sceneReady(page);
  await page.setViewportSize({ width: 320, height: 256 });
  await expect(page.locator('html')).toHaveClass(/lite/);
});

test('printing uses the light version and fits the paper', async ({ page }) => {
  await visit(page);
  await sceneReady(page);
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('html')).toHaveClass(/lite/);
  await expect(page.locator('header')).toHaveCSS('position', 'static');
  await expect(page.locator('.version-switch').first()).toBeHidden();
  await expect(page.locator('#scene')).toBeHidden();
  await expect(page.locator('.still').first()).toBeVisible();
  expect(await overflow(page)).toBe(0);
  for (const heading of await page.locator('.fit').all()) {
    const { x, width } = (await heading.boundingBox())!;
    expect(x + width).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => dispatchEvent(new Event('afterprint')));
  await expect(page.locator('html')).not.toHaveClass(/lite/);
});
