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
  gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.append(script);
}

/** The section goes in content_id, which Google Analytics reports as "Content ID" without any setup. */
export const sendToGoogle = (event: string, section: string): void => gtag('event', event, { content_id: section });

/** Stops counting and removes the cookies that Google's script set. */
export function stopGoogle(id: string): void {
  tagged[`ga-disable-${id}`] = true;
  for (const cookie of document.cookie.split('; ')) {
    const [name = ''] = cookie.split('=');
    if (!/^_ga(_|$)/.test(name)) continue;
    for (const domain of ['', `; domain=${location.hostname}`]) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
  }
}
