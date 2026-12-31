/** Puts each table of a post in a box that scrolls sideways, so a wide table never widens the page. */
import { defineHastPlugin } from 'satteri';

export const tablePlugin = defineHastPlugin({
  name: 'scrolling-tables',
  element: {
    filter: ['table'],
    visit(node, context) {
      const headings: string[] = [];
      const collect = (parent: { readonly children: typeof node.children }): void => {
        for (const child of parent.children) {
          if (child.type !== 'element') continue;
          if (child.tagName === 'th') headings.push(context.textContent(child));
          else collect(child);
        }
      };
      collect(node);
      context.wrapNode(node, {
        type: 'element',
        tagName: 'div',
        // The tab stop lets people without a mouse or touch screen scroll it. The headings tell a post's tables apart.
        properties: { className: ['table'], role: 'region', ariaLabel: `Table: ${headings.join(', ')}`, tabIndex: 0 },
        children: [],
      });
    },
  },
});
