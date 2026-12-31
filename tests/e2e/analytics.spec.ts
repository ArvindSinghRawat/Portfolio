import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { analytics, posts } from '../shared/content';
import { box, overflow, scrollPage, visit, watchRequests } from './helpers';

const GOOGLE = /googletagmanager|google-analytics/;
const prompt = (page: Page) => page.getByRole('region', { name: 'Analytics' });
const events = (page: Page) =>
  page.evaluate(() =>
    ((window as unknown as { dataLayer?: IArguments[] }).dataLayer ?? [])
      .map((command) => [...command])
      .filter(([kind]) => kind === 'event')
      .map(([, name, about]) => `${name} ${about.content_id}`),
  );

/** Nothing reaches Google from the tests. */
test.beforeEach(async ({ page }) => {
  await page.route(GOOGLE, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
});

test('visitors are asked after they start scrolling, and a refusal is kept', async ({ page }) => {
  const requests = watchRequests(page);
  const errors = await visit(page);
  await page.waitForLoadState('networkidle');
  await expect(prompt(page)).toBeHidden();
  await scrollPage(page, 200);
  await expect(prompt(page)).toBeInViewport({ ratio: 1 });
  expect(await overflow(page)).toBe(0);
  const { violations } = await new AxeBuilder({ page }).include('#analytics-prompt').analyze();
  expect(violations).toEqual([]);
  await page.getByRole('button', { name: analytics.decline }).click();
  await expect(prompt(page)).toBeHidden();

  await page.reload({ waitUntil: 'networkidle' });
  await scrollPage(page, 400);
  await expect(page.getByRole('button', { name: analytics.change })).toBeVisible();
  await expect(prompt(page)).toBeHidden();
  expect(requests.filter((url) => GOOGLE.test(url))).toEqual([]);
  expect(errors).toEqual([]);
});

test('the prompt does not cover the words of the story', async ({ page }) => {
  await visit(page);
  const length = await page.locator('#story').evaluate((story) => story.clientHeight - innerHeight);
  await scrollPage(page, (length * 1.15) / 4.35);
  await expect(prompt(page)).toBeVisible();
  const ask = await box(page, '#analytics-prompt');
  const header = await box(page, 'header');
  expect(ask.y).toBeGreaterThanOrEqual(header.y + header.height);
  for (const part of ['h2', 'p']) {
    const words = await box(page, `.caption:nth-of-type(2) ${part}`);
    const apart = words.y >= ask.y + ask.height || words.y + words.height <= ask.y || words.x + words.width <= ask.x;
    expect(apart, part).toBe(true);
  }
});

test('after a yes, reading a section is counted, until the visitor changes their mind', async ({ page }) => {
  const requests = watchRequests(page);
  await visit(page);
  await page.waitForLoadState('load');
  await scrollPage(page, 200);
  await page.getByRole('button', { name: analytics.allow, exact: true }).click();
  await scrollPage(page, 1e6);
  await expect.poll(() => events(page), { timeout: 10_000 }).toEqual(expect.arrayContaining(['section_view contact', 'section_read contact']));
  expect(await events(page)).not.toContain('section_view about');
  expect(requests.filter((url) => GOOGLE.test(url))).toHaveLength(1);

  await page.getByRole('button', { name: analytics.change }).click();
  await page.getByRole('button', { name: analytics.decline }).click();
  const before = (await events(page)).length;
  await page.locator('#about').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  expect(await events(page)).toHaveLength(before);
});

test('a post is counted under its own name', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('analytics', 'yes'));
  await visit(page, `blog/${posts[0]!.id}/`);
  await expect.poll(() => events(page)).toEqual([`section_view post-${posts[0]!.id}`]);
});

test('an ad blocker that stops Google does not change the page', async ({ page }) => {
  await page.unrouteAll();
  await page.route(GOOGLE, (route) => route.abort());
  await page.addInitScript(() => localStorage.setItem('analytics', 'yes'));
  const failed = page.waitForEvent('requestfailed', (request) => GOOGLE.test(request.url()));
  await page.goto('./');
  await failed;
  await expect(page.locator('html')).not.toHaveClass(/lite/);
});

test('the light version never asks and never contacts Google', async ({ page }) => {
  const requests = watchRequests(page);
  await page.addInitScript(() => localStorage.setItem('light-version', 'on'));
  await visit(page);
  await page.waitForLoadState('load');
  await scrollPage(page, 500);
  await page.waitForTimeout(300);
  await expect(prompt(page)).toBeHidden();
  expect(requests.filter((url) => GOOGLE.test(url))).toEqual([]);
});
