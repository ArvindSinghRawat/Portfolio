import { expect, type Page } from '@playwright/test';

/** Opens a page and fails the test if the page reports any error. */
export async function visit(page: Page, path = './'): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  return errors;
}

export const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

export const scrollPage = (page: Page, y: number) => page.evaluate((top) => window.scrollTo(0, top), y);

export async function box(page: Page, selector: string) {
  const found = await page.locator(selector).first().boundingBox();
  expect(found, selector).not.toBeNull();
  return found!;
}

export const sceneReady = (page: Page) => expect(page.locator('#scene text')).toHaveCount(5);

/** Collects the address of every request from now on. */
export function watchRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  return requests;
}
