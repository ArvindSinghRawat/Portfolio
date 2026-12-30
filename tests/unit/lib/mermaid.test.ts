// @vitest-environment happy-dom
import { markdownToHtml } from 'satteri';
import { describe, expect, it } from 'vitest';
import { diagramPlugin, drawDiagram } from '../../../src/lib/diagram/mermaid';

const chart = (...lines: string[]) => ['flowchart TD', ...lines, '  a[Orders] -->|events| b[(Store)]'].join('\n');
const described = chart('  accDescr: Orders "sends" events to <a> store & keeps them');
const figure = (html: string) => {
  document.body.innerHTML = html;
  return document.body.firstElementChild!;
};

describe('a Mermaid diagram', () => {
  it('is drawn with its words and a description', () => {
    const drawn = figure(drawDiagram(described));
    expect(drawn.outerHTML).toMatch(/^<figure class="diagram"><svg/);
    expect([...drawn.querySelectorAll('text')].map((text) => text.textContent)).toEqual(['events', 'Orders', 'Store']);
    const svg = drawn.querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('Orders "sends" events to <a> store & keeps them');
    expect(drawn.querySelector('figcaption')).toBeNull();
  });

  it('matches the approved drawing', async () => {
    const drawn = drawDiagram(chart('accTitle: Shop', 'accDescr: A shop', '  subgraph shop [Shop]', '  c[One<br>two]', '  end', '  c <--> a'));
    await expect(drawn).toMatchFileSnapshot('../drawings/diagram.html');
  });

  it('shows its title as a caption', () => {
    const drawn = drawDiagram(chart('accDescr:A store', '  accTitle : Where <events> go  '));
    expect(drawn).toContain('<figcaption>Where &lt;events> go</figcaption></figure>');
  });

  it('needs a description', () => {
    const message = 'A Mermaid diagram needs a line "accDescr: ..." that says what it shows';
    expect(() => drawDiagram(chart())).toThrow(message);
    expect(() => drawDiagram(chart('accDescr:   '))).toThrow(message);
  });

  it('uses the colours of the site, and nothing from other sites', () => {
    const drawn = drawDiagram(described);
    expect(drawn).not.toMatch(/var\(|color-mix|<style|@import|data-|\n/);
    expect(new Set(drawn.match(/#[0-9a-f]{3,6}\b/g))).toEqual(new Set(['#2b45ff', '#1b1110', '#fff', '#ffe1d8']));
    expect(drawn).toMatch(/<polygon [^>]*fill="#2b45ff"/);
    expect(drawn).toMatch(/<polyline [^>]*stroke="#1b1110"/);
    expect(drawn).toMatch(/<rect [^>]*fill="#ffe1d8" stroke="#1b1110"/);
    expect(drawn).toMatch(/<text [^>]*fill="#1b1110"/);
  });

  it('grows to one and a half times its size, with short numbers', () => {
    const drawn = drawDiagram(described);
    const [, width, height] = /viewBox="0 0 (\d+) (\d+)"/.exec(drawn)!;
    const [, largest] = /style="max-width:(\d+)px"/.exec(drawn)!;
    expect(Number(height)).toBeGreaterThan(Number(width));
    expect(Math.abs(Number(largest) - Number(width) * 1.5)).toBeLessThanOrEqual(1.5);
    expect(drawn).not.toMatch(/\d\.\d{2}/);
  });

  it('keeps its arrowheads apart from those of other diagrams', () => {
    const ids = (drawn: string) => [...drawn.matchAll(/ id="([^"]*)"/g)].map((match) => match[1]!);
    const [one, two] = [drawDiagram(described), drawDiagram(described.replace('Orders', 'Payments'))];
    expect(new Set([...ids(one), ...ids(two)]).size).toBe(4);
    for (const [, used] of one.matchAll(/url\(#([^)]*)\)/g)) expect(ids(one)).toContain(used);
    expect(ids(one)[0]).toMatch(/^d[0-9a-f]{8}-arrow$/);
    expect(drawDiagram(described)).toBe(one);
  });
});

describe('a post', () => {
  const html = (markdown: string) => {
    const result = markdownToHtml(markdown, { hastPlugins: [diagramPlugin] });
    return (result as { html: string }).html;
  };

  it('has its Mermaid blocks replaced by drawings', () => {
    const page = html(`Before\n\n\`\`\`mermaid\n${described}\n\`\`\`\n\nAfter`);
    expect(page).toContain('<figure class="diagram"><svg viewBox=');
    expect(page).not.toContain('flowchart');
    expect(page).toMatch(/Before[\s\S]*Orders[\s\S]*After/);
  });

  it('keeps its other blocks', () => {
    expect(html('```java\nint a;\n```')).toContain('<code class="language-java">int a;');
    expect(html('```\nmermaid\n```')).toContain('<pre><code>mermaid');
    expect(html('<pre>plain</pre>')).toContain('<pre>plain</pre>');
  });
});
