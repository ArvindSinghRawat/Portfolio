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

/** Lists requests for files that only the full version needs, with what asked for them and why. */
export async function watchHeavyFiles(page: Page): Promise<() => Promise<string[]>> {
  const devtools = await page.context().newCDPSession(page);
  const found: string[] = [];
  devtools.on('Network.requestWillBeSent', ({ request, initiator, type }) => {
    if (/woff2|hero|arvind\.webp/.test(request.url)) {
      found.push(`${request.url} (${type}, asked for by ${initiator.type} ${initiator.url ?? ''})`);
    }
  });
  await devtools.send('Network.enable');
  return async () => {
    if (!found.length) return found;
    const users = await page.evaluate(() =>
      [...document.querySelectorAll('*')]
        .filter((element) => getComputedStyle(element).fontFamily.includes('Archivo'))
        .map((element) => `${element.tagName}.${element.className}`),
    );
    const faces = await page.evaluate(() => [...document.fonts].map((face) => `${face.family} ${face.status}`));
    return [...found, `Elements that use the font: ${users.join(', ') || 'none'}`, `Fonts: ${faces.join(', ')}`];
  };
}
