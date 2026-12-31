import { markdownToHtml } from 'satteri';
import { expect, it } from 'vitest';
import { tablePlugin } from '../../../src/lib/content/tables';

it('puts each table in a named box that scrolls and can be reached with a keyboard', () => {
  const { html } = markdownToHtml('Before\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\nAfter', { hastPlugins: [tablePlugin] });
  expect(html.match(/<table/g)).toHaveLength(1);
  expect(html).toMatch(/<p>Before<\/p>\s*<div class="table" role="region" aria-label="Table: A, B" tabindex="0"><table>[\s\S]*<\/table><\/div>\s*<p>After<\/p>/);
});
