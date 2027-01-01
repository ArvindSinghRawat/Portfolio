/** Links that say where a reader came from. Google Analytics reads utm_source and utm_medium without any setup. */

/** The address with a note of the place it was shared in. */
export function tagged(address: string, source: string): string {
  const url = new URL(address);
  url.searchParams.set('utm_source', source);
  url.searchParams.set('utm_medium', 'share');
  return url.href;
}

export interface ShareLink {
  readonly label: string;
  readonly href: string;
}

export function shareLinks(address: string, title: string): ShareLink[] {
  const part = encodeURIComponent;
  return [
    { label: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${part(tagged(address, 'linkedin'))}` },
    { label: 'WhatsApp', href: `https://wa.me/?text=${part(`${title} ${tagged(address, 'whatsapp')}`)}` },
    { label: 'Email', href: `mailto:?subject=${part(title)}&body=${part(tagged(address, 'email'))}` },
  ];
}
