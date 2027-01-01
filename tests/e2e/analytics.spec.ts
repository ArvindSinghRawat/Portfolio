import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { analytics, posts, writing } from '../shared/content';
import { box, overflow, scrollPage, visit, watchRequests } from './helpers';

const GOOGLE = /googletagmanager|google-analytics/;
const prompt = (page: Page) => page.getByRole('region', { name: 'Analytics' });
const events = (page: Page) =>
  page.evaluate(() =>
    ((window as unknown as { dataLayer?: IArguments[] }).dataLayer ?? [])
      .map((command) => [...command])
      .filter(([kind]) => kind === 'event')
      .map(([, name, about]) => `${name} ${about.content_id}${about.content_type ? ` ${about.content_type}` : ''}`),
  );

/** Opens the light version, and collects what it sends to Google. */
async function useLightVersion(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    localStorage.setItem('light-version', 'on');
    const sent: string[] = [];
    Object.assign(window, { sent });
    navigator.sendBeacon = (address) => sent.push(String(address)) > 0;
  });
  return async () => {
    const sent = await page.evaluate(() => (window as unknown as { sent: string[] }).sent);
    return sent.map((address) => new URL(address).searchParams).map((query) => `${query.get('en')} ${query.get('ep.content_id')}`);
  };
}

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
  const { width, height } = page.viewportSize()!;
  // On phones it is a slim bar, so that the headings below the story can be read.
  if (ask.width === width) expect(ask.height).toBeLessThan(height * 0.15);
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
  const name = `post-${posts[0]!.id}`;
  await expect.poll(() => events(page)).toEqual(expect.arrayContaining([`section_view ${name}`, `part_view ${name} 1. Opening`]));
});

test('a post is read at its last line, before the links below it', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => localStorage.setItem('analytics', 'yes'));
  const { id } = posts[0]!;
  await visit(page, `blog/${id}/`);
  await expect(page.locator('#opinion')).toBeVisible();
  await page.locator('article .text > :last-child').evaluate((last) => last.scrollIntoView({ block: 'end' }));
  await page.clock.runFor(10 * 60_000);
  const counted = await events(page);
  expect(counted.filter((event) => event.startsWith('section_'))).toEqual([`section_view post-${id}`, `section_read post-${id}`]);
  // The visitor jumped to the end, so the middle was never seen.
  expect(counted.filter((event) => event.startsWith('part_view')).at(-1)).toContain(await page.locator('article h2').last().innerText());
  expect(counted.some((event) => event.startsWith(`part_view post-${id} 2.`))).toBe(false);
});

test('a reader can say whether they liked a post, once they allow counting', async ({ page }) => {
  const { id } = posts[0]!;
  const { question, no, reasons, thanks } = analytics.opinion;
  const errors = await visit(page, `blog/${id}/`);
  await page.waitForLoadState('load');
  const opinion = page.getByRole('region', { name: question });
  await page.locator('#opinion').scrollIntoViewIfNeeded();
  expect(await overflow(page)).toBe(0);
  const { violations } = await new AxeBuilder({ page }).include('#opinion').analyze();
  expect(violations).toEqual([]);
  // The keyboard works even where the prompt is on top of the question.
  await opinion.getByRole('button', { name: no }).press('Enter');
  await expect(page.getByText(thanks)).toBeHidden();
  await page.getByRole('button', { name: analytics.allow, exact: true }).click();
  await expect(page.getByRole('button', { name: reasons[0]! })).toBeVisible();
  expect(await overflow(page)).toBe(0);
  expect((await new AxeBuilder({ page }).include('#opinion').analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: reasons[0]! }).click();
  await expect(page.getByText(thanks)).toBeVisible();
  expect(await events(page)).toEqual(expect.arrayContaining([`post_dislike post-${id}`, `post_dislike_reason post-${id} ${reasons[0]!}`]));

  await page.reload({ waitUntil: 'load' });
  await expect(page.getByRole('button', { name: analytics.change })).toBeVisible();
  await expect(page.locator('#opinion')).toBeHidden();
  expect(errors).toEqual([]);
});

test('a reader of the light version can say whether they liked a post', async ({ page }) => {
  const sent = await useLightVersion(page);
  const { id } = posts[0]!;
  const errors = await visit(page, `blog/${id}/`);
  await page.waitForLoadState('load');
  const opinion = page.getByRole('region', { name: analytics.opinion.question });
  await opinion.getByRole('button', { name: analytics.opinion.yes }).press('Enter');
  expect(await sent()).toEqual([]);
  await page.getByRole('button', { name: analytics.allow, exact: true }).click();
  await expect(page.getByText(analytics.opinion.thanks)).toBeVisible();
  expect(await sent()).toEqual(expect.arrayContaining(['page_view null', `post_like post-${id}`]));
  expect(await overflow(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('a post can be shared, also from the light version', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('light-version', 'on');
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (text: string) => Object.assign(window, { copied: text }) } });
  });
  const errors = await visit(page, `blog/${posts[0]!.id}/`);
  const share = page.getByRole('region', { name: writing.share.title });
  await expect(share.getByRole('link')).toHaveCount(3);
  await share.getByRole('button', { name: writing.share.copy }).click();
  await expect(share.getByText(writing.share.copied)).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toMatch(
    new RegExp(`/blog/${posts[0]!.id}/\\?utm_source=copied-link&utm_medium=share$`),
  );
  expect(await overflow(page)).toBe(0);
  expect(errors).toEqual([]);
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

test('the light version asks too, and counts without the script from Google', async ({ page }) => {
  const requests = watchRequests(page);
  const sent = await useLightVersion(page);
  const errors = await visit(page);
  await page.waitForLoadState('load');
  await expect(prompt(page)).toBeHidden();
  await scrollPage(page, 200);
  await expect(prompt(page)).toBeInViewport({ ratio: 1 });
  expect(await overflow(page)).toBe(0);
  expect((await new AxeBuilder({ page }).include('#analytics-prompt').analyze()).violations).toEqual([]);
  expect(await sent()).toEqual([]);
  expect(await page.context().cookies()).toEqual([]);

  await page.getByRole('button', { name: analytics.allow, exact: true }).click();
  await scrollPage(page, 1e6);
  await expect.poll(sent, { timeout: 10_000 }).toEqual(expect.arrayContaining(['page_view null', 'section_view contact', 'section_read contact']));
  expect(requests.filter((url) => GOOGLE.test(url))).toEqual([]);

  await page.getByRole('button', { name: analytics.change }).click();
  await page.getByRole('button', { name: analytics.decline }).click();
  expect(await page.context().cookies()).toEqual([]);
  expect(errors).toEqual([]);
});
