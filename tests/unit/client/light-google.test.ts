// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const NOW = Date.UTC(2027, 0, 1) / 1000;
let counter: typeof import('../../../src/client/light-google');
let beacon: ReturnType<typeof vi.fn<(address: string) => boolean>>;
let hidden: boolean;

const sent = () => beacon.mock.calls.map(([address]) => Object.fromEntries(new URL(address).searchParams));
const cookies = () => Object.fromEntries(document.cookie.split('; ').filter(Boolean).map((cookie) => cookie.split('=')));
const clearCookies = () => {
  for (const name of Object.keys(cookies())) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
};
const setHidden = (value: boolean) => {
  hidden = value;
  document.dispatchEvent(new Event('visibilitychange'));
};
/** Each page has its own copy of the script. */
async function openPage() {
  counter?.stopLight();
  vi.resetModules();
  counter = await import('../../../src/client/light-google');
  counter.startLight('G-1');
  return sent().at(-1)!;
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW * 1000 });
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  hidden = false;
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  beacon = vi.fn(() => true);
  Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true });
  document.title = 'Ada & co';
  clearCookies();
});
afterEach(() => {
  counter.stopLight();
  vi.useRealTimers();
});

describe('a page view', () => {
  it('says everything that Google needs, and refuses ads', async () => {
    const view = await openPage();
    expect(beacon.mock.calls[0]![0]).toMatch(/^https:\/\/www\.google-analytics\.com\/g\/collect\?v=2&tid=G-1&/);
    expect(view).toEqual({
      v: '2', tid: 'G-1', _p: '1073741823', cid: `1073741823.${NOW}`, sid: `${NOW}`, sct: '1', seg: '0', _s: '1',
      gcs: 'G101', npa: '1', ul: navigator.language.toLowerCase(), sr: `${screen.width}x${screen.height}`,
      dl: location.href, dr: document.referrer, dt: 'Ada & co', en: 'page_view', 'ep.content_group': 'Light version',
      _et: '0', _ss: '1', _fv: '1',
    });
    expect(cookies()).toEqual({ _ga: `GA1.1.1073741823.${NOW}`, _ga_light: `${NOW}.1.${NOW}` });
  });

  it('belongs to the person that the full version already knows', async () => {
    document.cookie = '_ga=GA1.1.123.456; path=/';
    const view = await openPage();
    expect(view.cid).toBe('123.456');
    expect(view).not.toHaveProperty('_fv');
    expect(view._ss).toBe('1');
    expect(cookies()._ga).toBe('GA1.1.123.456');
  });

  it('on a second page goes on with the visit, which is then engaged', async () => {
    await openPage();
    vi.advanceTimersByTime(1_799_000);
    const view = await openPage();
    expect(view).toMatchObject({ cid: `1073741823.${NOW}`, sid: `${NOW}`, sct: '1', seg: '1', _et: '0' });
    expect(view).not.toHaveProperty('_ss');
    expect(view).not.toHaveProperty('_fv');
  });

  it('starts a new visit after half an hour without activity', async () => {
    await openPage();
    vi.advanceTimersByTime(1_000_000);
    counter.sendLight('section_view', 'work');
    vi.advanceTimersByTime(1_000_000);
    expect(await openPage()).toMatchObject({ sid: `${NOW}`, sct: '1' });
    vi.advanceTimersByTime(1_800_000);
    const view = await openPage();
    expect(view).toMatchObject({ sid: `${NOW + 3800}`, sct: '2', seg: '0', _ss: '1' });
    expect(view).not.toHaveProperty('_fv');
  });
});

describe('an event', () => {
  it('has what it is about, a detail if there is one, and the time since the last one', async () => {
    await openPage();
    vi.advanceTimersByTime(9000);
    counter.sendLight('section_view', 'work');
    vi.advanceTimersByTime(1000);
    counter.sendLight('post_share', 'post-a', 'LinkedIn');
    const [, first, second] = sent();
    expect(first).toMatchObject({ en: 'section_view', 'ep.content_id': 'work', _et: '9000', seg: '0', _s: '2' });
    expect(first).not.toHaveProperty('ep.content_type');
    expect(second).toMatchObject({ en: 'post_share', 'ep.content_id': 'post-a', 'ep.content_type': 'LinkedIn', _et: '1000', seg: '1', _s: '3' });
  });
});

describe('the time on the page', () => {
  it('is reported when the visitor leaves, without the time in the background', async () => {
    await openPage();
    vi.advanceTimersByTime(4000);
    setHidden(true);
    expect(sent()[1]).toMatchObject({ en: 'user_engagement', _et: '4000' });
    vi.advanceTimersByTime(60_000);
    setHidden(false);
    expect(beacon).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(3000);
    setHidden(true);
    expect(sent()[2]).toMatchObject({ en: 'user_engagement', _et: '3000', seg: '0' });
  });

  it('starts when a page that opened in the background is shown', async () => {
    hidden = true;
    await openPage();
    vi.advanceTimersByTime(60_000);
    setHidden(false);
    vi.advanceTimersByTime(2000);
    counter.sendLight('section_view', 'work');
    expect(sent()[1]).toMatchObject({ _et: '2000' });
  });
});

it('sends nothing before the start or after the end, and can start again', async () => {
  vi.resetModules();
  counter = await import('../../../src/client/light-google');
  counter.sendLight('section_view', 'work');
  expect(beacon).not.toHaveBeenCalled();
  counter.startLight('G-1');
  vi.advanceTimersByTime(5000);
  counter.stopLight();
  clearCookies();
  counter.sendLight('section_view', 'work');
  setHidden(true);
  expect(beacon).toHaveBeenCalledTimes(1);
  expect(document.cookie).toBe('');
  hidden = false;
  counter.startLight('G-1');
  expect(sent()[1]).toMatchObject({ en: 'page_view', _et: '0', _s: '1', _fv: '1' });
});
