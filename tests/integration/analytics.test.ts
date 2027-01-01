import { expect, it } from 'vitest';
import { analytics, published } from '../shared/content';
import { open, pages, read } from './site';

const { measurementId: id } = analytics;

it('every page asks before it counts, and only when there is a measurement ID', () => {
  for (const page of pages()) {
    const prompt = open(page).querySelector('#analytics-prompt');
    expect(prompt?.getAttribute('data-id'), page).toBe(id);
    if (prompt) expect(prompt.hasAttribute('hidden'), page).toBe(true);
    expect(open(page).querySelectorAll('.analytics-change'), page).toHaveLength(id ? 1 : 0);
    // Google's script is only ever added after a visitor allows it.
    expect(read(page), page).not.toContain('googletagmanager');
  }
});

it('sections have different names', () => {
  const names = [...open('index.html').querySelectorAll('[data-section]')].map((element) => element.getAttribute('data-section'));
  expect(names.length).toBeGreaterThan(5);
  expect(new Set(names).size).toBe(names.length);
});

it('every post asks whether the reader liked it, under the name its reading is counted under', () => {
  for (const { id: post } of published) {
    const page = open(`blog/${post}/index.html`);
    const question = page.querySelector('#opinion');
    expect(page.querySelector('article [data-section]')?.getAttribute('data-section'), post).toBe(`post-${post}`);
    expect(question?.getAttribute('data-post'), post).toBe(id && `post-${post}`);
    if (question) expect(question.hasAttribute('hidden'), post).toBe(true);
  }
});
