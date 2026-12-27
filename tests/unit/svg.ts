/** Wraps drawing markup in a complete SVG, so that the saved drawings open in any viewer. */
export const svgFile = (viewBox: string, body: string, background = '#ff5a36'): string => {
  const [x, y, width, height] = viewBox.split(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${background}"/>${body.replaceAll('><', '>\n<')}</svg>\n`;
};
