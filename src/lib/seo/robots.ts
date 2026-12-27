/** robots.txt: every crawler is welcome, and the sitemap is named. */
export const robotsTxt = (sitemap: string): string =>
  ['User-agent: *', 'Allow: /', '', `Sitemap: ${sitemap}`, ''].join('\n');
