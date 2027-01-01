/** Talks to Google Analytics. Nothing here runs before the visitor has allowed it. */

type Tagged = Window & { dataLayer?: unknown[] } & Record<`ga-disable-${string}`, boolean>;
const tagged = window as unknown as Tagged;

function gtag(..._command: unknown[]): void {
  // Google's script accepts only an arguments object here, not an array.
  tagged.dataLayer!.push(arguments);
}

/** Counts the visit. Google's script is downloaded the first time only. */
export function startGoogle(id: string): void {
  tagged[`ga-disable-${id}`] = false;
  if (tagged.dataLayer) return;
  tagged.dataLayer = [];
  gtag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  gtag('js', new Date());
  gtag('config', id, { content_group: 'Full version', allow_google_signals: false, allow_ad_personalization_signals: false });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.append(script);
}

/**
 * Google Analytics reports content_id as "Content ID" and content_type as "Content type" without any
 * setup. The first says what the event is about, such as a post. The second adds a detail.
 */
export const sendToGoogle = (event: string, about: string, detail?: string): void =>
  gtag('event', event, { content_id: about, ...(detail !== undefined && { content_type: detail }) });

/** Stops counting and removes the cookies, also those from the light version. */
export function stopGoogle(id: string): void {
  tagged[`ga-disable-${id}`] = true;
  for (const cookie of document.cookie.split('; ')) {
    const [name = ''] = cookie.split('=');
    if (!/^_ga(_|$)/.test(name)) continue;
    for (const domain of ['', `; domain=${location.hostname}`]) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
  }
}
