import { expect, it } from 'vitest';
import { shareLinks, tagged } from '../../../src/lib/site/share';

const POST = 'https://a.example/blog/post/';

it('notes where a link was shared', () => {
  expect(tagged(POST, 'email')).toBe(`${POST}?utm_source=email&utm_medium=share`);
});

it('gives each place its own link, and keeps the title whole', () => {
  const links = shareLinks(POST, 'Tea & cake?');
  expect(links.map(({ label }) => label)).toEqual(['LinkedIn', 'WhatsApp', 'Email']);
  const [linkedIn, whatsApp, email] = links.map(({ href }) => new URL(href));
  expect(linkedIn!.origin + linkedIn!.pathname).toBe('https://www.linkedin.com/sharing/share-offsite/');
  expect([...linkedIn!.searchParams]).toEqual([['url', tagged(POST, 'linkedin')]]);
  expect(whatsApp!.origin).toBe('https://wa.me');
  expect([...whatsApp!.searchParams]).toEqual([['text', `Tea & cake? ${tagged(POST, 'whatsapp')}`]]);
  expect(email!.protocol).toBe('mailto:');
  expect([...email!.searchParams]).toEqual([['subject', 'Tea & cake?'], ['body', tagged(POST, 'email')]]);
});
