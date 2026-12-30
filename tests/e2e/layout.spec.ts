import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { kindPages, posts } from '../shared/content';
import { box, overflow, sceneReady, scrollPage, visit } from './helpers';

// The site is built with drafts here, so every post file has a page.
const PAGES = ['./', 'blog/', ...posts.map((post) => `blog/${post.id}/`), ...kindPages(posts), 'missing/'];

for (const path of PAGES) {
  test(`${path} fits the screen and passes accessibility checks`, async ({ page }) => {
    await visit(page, path);
    expect(await overflow(page)).toBe(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
  });
}

// Smaller and larger than the screens the other tests use, from a folded phone to a 4K monitor.
test('the blog fits the smallest and largest screens', async ({ page }, { project }) => {
  test.skip(project.name !== 'laptop', 'sets its own sizes');
  for (const path of PAGES.filter((name) => name.startsWith('blog/'))) {
    await visit(page, path);
    for (const width of [280, 320, 344, 1024, 2560, 3840]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await overflow(page), `${path} at ${width}`).toBe(0);
      const tooWide = await page.locator('main :is(h1, h2, h3, p, a, li)').evaluateAll((parts) =>
        parts.filter((part) => part.getBoundingClientRect().right > innerWidth || part.scrollWidth > part.clientWidth + 1 && getComputedStyle(part).display !== 'inline').map((part) => part.textContent),
      );
      expect(tooWide, `${path} at ${width}`).toEqual([]);
    }
  }
});

test('long words and wide tables in a post do not widen the page', async ({ page }) => {
  await visit(page, `blog/${posts[0]!.id}/`);
  await page.locator('article').evaluate((article) => {
    const long = 'averylongwordwithoutanybreaks'.repeat(5);
    const cells = '<td>unbreakable-measurement</td>'.repeat(12);
    article.querySelector('h1')!.textContent = long;
    article.insertAdjacentHTML('beforeend', `<h2>${long}</h2><p><code>${long}</code> <a href="./">${long}</a></p><div class="table"><table><tr>${cells}</tr></table></div>`);
  });
  expect(await overflow(page)).toBe(0);
  const { inside, shown } = await page.locator('.table').last().evaluate((table) => ({ inside: table.scrollWidth, shown: table.clientWidth }));
  expect(inside).toBeGreaterThan(shown);
});

test('the opening shows the name, introduction and light version switch without overlap', async ({ page }) => {
  await visit(page);
  await expect(page.locator('#scene text')).toHaveCount(5);
  const { width, height } = page.viewportSize()!;
  const name = await box(page, 'h1');
  const introduction = await box(page, '.opening p');
  const button = await box(page, '.opening .version-switch');
  const header = await box(page, 'header');
  for (const part of [name, introduction, button]) {
    expect(part.x).toBeGreaterThanOrEqual(0);
    expect(part.x + part.width).toBeLessThanOrEqual(width);
    expect(part.y).toBeGreaterThanOrEqual(header.height);
    expect(part.y + part.height).toBeLessThanOrEqual(height);
  }
  const [first, second, third] = [name, introduction, button].sort((a, b) => a.y - b.y);
  expect(first!.y + first!.height).toBeLessThanOrEqual(second!.y);
  expect(second!.y + second!.height).toBeLessThanOrEqual(third!.y);
  expect(button.height).toBeGreaterThanOrEqual(44);

  // The buildings stay clear of the words, and large enough to read as buildings.
  const labels = await page.evaluate(() =>
    [...document.querySelectorAll('#scene text')].map((label) => label.getBoundingClientRect().toJSON() as DOMRect),
  );
  const top = Math.min(...labels.map((label) => label.top));
  const bottom = Math.max(...labels.map((label) => label.bottom));
  expect(bottom - top).toBeGreaterThan(height * 0.15);
  for (const label of labels) {
    expect(label.bottom).toBeLessThanOrEqual(name.y);
    const beside = label.left >= introduction.x + introduction.width;
    expect(beside || label.bottom <= introduction.y).toBe(true);
  }
});

test('giant lines fill the width of their container', async ({ page }) => {
  await visit(page);
  for (const heading of await page.locator('.fit').all()) {
    const fit = await heading.evaluate((element) => {
      const lines = [...element.querySelectorAll('span')].map((line) => line.getBoundingClientRect());
      const room = element.getBoundingClientRect();
      return (Math.max(...lines.map((line) => line.right)) - room.left) / room.width;
    });
    expect(fit).toBeLessThanOrEqual(1);
    expect(fit).toBeGreaterThan(0.97);
  }
});

test('the opening does not move when its script arrives', async ({ page }) => {
  let release = (): void => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route(/astro_type_script[^/]*\.js$/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('./', { waitUntil: 'commit' });
  await page.locator('#contact').waitFor({ state: 'attached' });
  await page.evaluate(() => document.fonts.load('900 20px "Archivo Variable"'));
  const before = [await box(page, 'h1'), await box(page, '.opening p')];
  release();
  await sceneReady(page);
  const after = [await box(page, 'h1'), await box(page, '.opening p')];
  // The starting size is close, not exact.
  const slack = page.viewportSize()!.height * 0.02;
  after.forEach((part, i) => expect(Math.abs(part.y - before[i]!.y)).toBeLessThan(slack));
});

test('each story caption is readable when its turn comes', async ({ page }) => {
  await visit(page);
  const { height } = page.viewportSize()!;
  const length = await page.locator('#story').evaluate((story) => story.clientHeight - innerHeight);
  for (const stage of [1, 2, 3, 4]) {
    await scrollPage(page, (length * (stage + 0.15)) / 4.35);
    const caption = page.locator('.caption').nth(stage);
    await expect(caption).toHaveCSS('opacity', '1');
    const area = (await caption.boundingBox())!;
    expect(area.y).toBeGreaterThanOrEqual(60);
    expect(area.y + area.height).toBeLessThanOrEqual(height);
  }
});

test('every section can be reached from the header', async ({ page }) => {
  await visit(page);
  const links = page.getByRole('navigation', { name: 'Main' }).getByRole('link');
  await expect(links).toHaveText(['Work', 'About', 'Writing', 'Contact']);
  for (const link of await links.all()) await expect(link).toBeInViewport({ ratio: 1 });
  for (const [name, section] of [['Work', '#work'], ['About', '#about'], ['Contact', '#contact']] as const) {
    await page.locator('nav').getByRole('link', { name }).click();
    await expect(page.locator(section)).toBeInViewport();
  }
  await page.locator('nav').getByRole('link', { name: 'Writing' }).click();
  await expect(page).toHaveURL(/\/blog\/$/);
});
