/**
 * Counts visits to the light version with Google Analytics, without Google's script, which is larger
 * than that whole page. It sends what that script would send, to the same address. Google does not
 * document these requests, so if it changes them, light visits silently stop being counted.
 *
 * Nothing here runs before the visitor has allowed it.
 */
const ADDRESS = 'https://www.google-analytics.com/g/collect';
/** Google Analytics starts a new visit after this long without a sign of the visitor. */
const VISIT_ENDS_S = 30 * 60;
/** From here on, Google Analytics calls a visit engaged. So is every visit to more than one page. */
const ENGAGED_MS = 10_000;
/** 400 days, the longest that browsers keep a cookie. */
const KEPT_S = 400 * 24 * 60 * 60;

/** Google's own cookie, so that a person who uses both versions is counted once. */
const VISITOR = '_ga';
/** When this visit started, how many there have been, and when the visitor was last active. */
const VISIT = '_ga_light';

const inSeconds = (): number => Math.floor(Date.now() / 1000);
const readCookie = (name: string): string => new RegExp(`(?:^|; )${name}=([^;]*)`).exec(document.cookie)?.[1] ?? '';
const saveCookie = (name: string, value: string): void => {
  document.cookie = `${name}=${value}; max-age=${KEPT_S}; path=/`;
};

interface Visit {
  readonly id: string;
  readonly page: number;
  readonly visitor: string;
  readonly started: number;
  readonly number: number;
  readonly engaged: boolean;
  sent: number;
}
/** What is being counted. Without it, nothing is sent. */
let visit: Visit | undefined;
/** Time on the screen in all, and since when it has been there. A tab in the background has no start. */
let shownMs = 0;
let shownSince: number | undefined;
let reportedMs = 0;

const randomId = (): number => Math.floor(Math.random() * 0x7fffffff);

function timeShown(): number {
  return shownMs + (shownSince === undefined ? 0 : performance.now() - shownSince);
}

function send(event: string, details: Record<string, string>): void {
  if (!visit) return;
  const shown = Math.round(timeShown());
  const query = new URLSearchParams({
    v: '2',
    tid: visit.id,
    _p: `${visit.page}`,
    cid: visit.visitor,
    sid: `${visit.started}`,
    sct: `${visit.number}`,
    seg: visit.engaged || shown >= ENGAGED_MS ? '1' : '0',
    _s: `${(visit.sent += 1)}`,
    // Allowed for statistics, refused for ads.
    gcs: 'G101',
    npa: '1',
    ul: navigator.language.toLowerCase(),
    sr: `${screen.width}x${screen.height}`,
    dl: location.href,
    dr: document.referrer,
    dt: document.title,
    en: event,
    'ep.content_group': 'Light version',
    _et: `${shown - reportedMs}`,
    ...details,
  });
  reportedMs = shown;
  saveCookie(VISIT, `${visit.started}.${visit.number}.${inSeconds()}`);
  // It arrives even when the page is closing, and holds nothing else up.
  navigator.sendBeacon(`${ADDRESS}?${query}`);
}

function onVisibility(): void {
  if (document.hidden) {
    shownMs = timeShown();
    shownSince = undefined;
    // This may be the last chance to say how long the visitor stayed.
    send('user_engagement', {});
  } else {
    shownSince = performance.now();
  }
}

/** Counts the visit and the page. */
export function startLight(id: string): void {
  const known = /\d+\.\d+$/.exec(readCookie(VISITOR))?.[0];
  const visitor = known ?? `${randomId()}.${inSeconds()}`;
  saveCookie(VISITOR, `GA1.1.${visitor}`);

  const [started = 0, number = 0, last = 0] = readCookie(VISIT).split('.').map(Number);
  const goesOn = inSeconds() - last < VISIT_ENDS_S;
  visit = {
    id,
    visitor,
    page: randomId(),
    started: goesOn ? started : inSeconds(),
    number: goesOn ? number : number + 1,
    engaged: goesOn,
    sent: 0,
  };
  shownMs = 0;
  reportedMs = 0;
  shownSince = document.hidden ? undefined : performance.now();
  document.addEventListener('visibilitychange', onVisibility);
  send('page_view', { ...(!goesOn && { _ss: '1' }), ...(!known && { _fv: '1' }) });
}

export const sendLight = (event: string, about: string, detail?: string): void =>
  send(event, { 'ep.content_id': about, ...(detail !== undefined && { 'ep.content_type': detail }) });

/** Stops counting. The cookies are removed together with those from Google's script. */
export function stopLight(): void {
  visit = undefined;
  document.removeEventListener('visibilitychange', onVisibility);
}
