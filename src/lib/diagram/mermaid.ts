/**
 * Draws the Mermaid diagrams in posts while the site is built, so no visitor downloads Mermaid.
 * A diagram needs a line "accDescr: ..." that describes it for people who cannot see it. An
 * optional line "accTitle: ..." becomes its caption. Both are part of Mermaid's own language.
 */
import { createHash } from 'node:crypto';
import { renderMermaidSVG } from 'beautiful-mermaid';
import { defineHastPlugin, htmlToHast } from 'satteri';
import { COBALT, INK, PINK } from '../iso/palette';

/** The parts that are not ink, which is what lines and words are. */
const COLOURS: Record<string, string> = {
  '--bg': '#fff',
  '--_group-fill': '#fff',
  '--_inner-stroke': '#fff',
  '--_node-fill': PINK,
  '--_group-hdr': PINK,
  '--_key-badge': PINK,
  '--_arrow': COBALT,
};
const LAYOUT = { transparent: true, padding: 4, nodeSpacing: 18, layerSpacing: 34 };
/** Large screens show a diagram this much larger than it is drawn, and no more. */
const LARGEST = 1.5;

const escape = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function takeLine(code: string, name: string): { value: string; rest: string } {
  const line = new RegExp(`^\\s*${name}\\s*:(.*)$`, 'm');
  return { value: line.exec(code)?.[1]?.trim() ?? '', rest: code.replace(line, '') };
}

export function drawDiagram(code: string): string {
  const description = takeLine(code, 'accDescr');
  const title = takeLine(description.rest, 'accTitle');
  if (!description.value) {
    throw new Error('A Mermaid diagram needs a line "accDescr: ..." that says what it shows');
  }
  // Keeps the arrowheads apart from those of other diagrams on the page.
  const id = `d${createHash('sha256').update(code).digest('hex').slice(0, 8)}`;
  const svg = renderMermaidSVG(title.rest.trim(), LAYOUT);
  const [, width = '0', height = '0'] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg) ?? [];
  const body = svg
    .replace(/^<svg[^>]*>\s*/, '')
    // The styles ask Google for a font and use colours that browsers from 2022 do not know.
    .replace(/<style>[\s\S]*?<\/style>\s*/, '')
    .replace(/var\((--[\w-]+)\)/g, (_, name: string) => COLOURS[name] ?? INK)
    .replace(/ (?:data-[\w-]+|class)="[^"]*"/g, '')
    .replace(/\d+\.\d{2,}/g, (number) => String(Math.round(Number(number) * 10) / 10))
    .replace(/arrowhead/g, `${id}-arrow`)
    .replace(/\s*\n\s*/g, '');
  const largest = Math.round(Number(width) * LARGEST);
  const open = `<svg viewBox="0 0 ${Math.ceil(Number(width))} ${Math.ceil(Number(height))}" role="img" aria-label="${escape(description.value)}" style="max-width:${largest}px">`;
  const caption = title.value && `<figcaption>${escape(title.value)}</figcaption>`;
  return `<figure class="diagram">${open}${body}${caption}</figure>`;
}

/** Replaces each ```mermaid block in a post with its drawing. */
export const diagramPlugin = defineHastPlugin({
  name: 'mermaid',
  element: {
    filter: ['pre'],
    visit(node, context) {
      const [code] = node.children;
      if (code?.type !== 'element') return undefined;
      const names = code.properties.className;
      if (!Array.isArray(names) || !names.includes('language-mermaid')) return undefined;
      const tree = htmlToHast(drawDiagram(context.textContent(code)), { fragment: true });
      return 'children' in tree ? (tree.children[0] as typeof node) : undefined;
    },
  },
});
