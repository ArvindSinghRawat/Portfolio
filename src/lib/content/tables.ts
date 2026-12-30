/** Puts each table of a post in a box that scrolls sideways, so a wide table never widens the page. */
import { defineHastPlugin } from 'satteri';

export const tablePlugin = defineHastPlugin({
  name: 'scrolling-tables',
  element: {
    filter: ['table'],
    visit(node, context) {
      context.wrapNode(node, {
        type: 'element',
        tagName: 'div',
        // The tab stop lets people without a mouse or touch screen scroll it.
        properties: { className: ['table'], role: 'region', ariaLabel: 'Table', tabIndex: 0 },
        children: [],
      });
    },
  },
});
