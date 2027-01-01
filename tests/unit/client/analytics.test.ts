// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { find } from '../../../src/client/dom';
import { measure } from './page';

type Tagged = { dataLayer?: ArrayLike<unknown>[]; 'ga-disable-G-1'?: boolean };
const tagged = window as unknown as Tagged;
const prompt = () => find('#analytics-prompt');
const change = () => find<HTMLButtonElement>('.analytics-change');
const scripts = () => [...document.head.querySelectorAll('script')];
const commands = () => (tagged.dataLayer ?? []).map((command) => [...(command as unknown[])]);
const events = () => commands().filter(([kind]) => kind === 'event');
const click = (selector: string) => find<HTMLButtonElement>(selector).click();

/** What the light version sends, without Google's script. */
let beacon: ReturnType<typeof vi.fn<(address: string) => boolean>>;
const lightEvents = () =>
  beacon.mock.calls.map(([address]) => new URL(address).searchParams).map((query) => [query.get('en'), query.get('ep.content_id')]);

let listeners: Record<string, { listener: () => void; options: unknown }>;

async function start({ choice, light = false }: { choice?: string; light?: boolean } = {}) {
  if (choice) localStorage.setItem('analytics', choice);
  document.documentElement.className = light ? 'lite' : '';
  vi.resetModules();
  await import('../../../src/client/analytics');
  listeners.load?.listener();
}

beforeEach(() => {
  vi.useFakeTimers();
  // Only the address of Google's script is checked. Nothing is downloaded.
  Object.assign((window as unknown as { happyDOM: { settings: object } }).happyDOM.settings, { disableJavaScriptFileLoading: true, handleDisabledFileLoadingAsSuccess: true });
  localStorage.clear();
  delete tagged.dataLayer;
  delete tagged['ga-disable-G-1'];
  listeners = {};
  beacon = vi.fn(() => true);
  Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true });
  vi.stubGlobal('innerHeight', 800);
  vi.stubGlobal('addEventListener', (type: string, listener: () => void, options: unknown) => {
    listeners[type] = { listener, options };
  });
  document.head.innerHTML = '';
  document.body.innerHTML = `
    <section id="analytics-prompt" data-id="G-1" hidden>
      <button id="analytics-allow"></button><button id="analytics-decline"></button>
    </section>
    <section data-section="work">${'word '.repeat(40)}</section>
    <section data-section="about">A few words</section>
    <button class="analytics-change" hidden></button>`;
  measure('[data-section=work]', { top: 0, width: 100, height: 600 });
  measure('[data-section=about]', { top: 900, width: 100, height: 600 });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('asking', () => {
  it('waits for the page to load and the first scroll, and contacts nobody', async () => {
    await start();
    expect(listeners.load!.options).toEqual({ once: true });
    expect(prompt().hidden).toBe(true);
    listeners.scroll!.listener();
    expect(listeners.scroll!.options).toEqual({ once: true, passive: true });
    expect(prompt().hidden).toBe(false);
    expect(change().hidden).toBe(true);
    vi.advanceTimersByTime(60_000);
    expect(tagged.dataLayer).toBeUndefined();
    expect(scripts()).toEqual([]);
  });

  it('happens in the light version too, and contacts nobody', async () => {
    await start({ light: true });
    listeners.scroll!.listener();
    expect(prompt().hidden).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(beacon).not.toHaveBeenCalled();
    click('#analytics-decline');
    vi.advanceTimersByTime(60_000);
    expect(beacon).not.toHaveBeenCalled();
  });

  it('does not happen when storage is blocked', async () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); } });
    await start();
    expect(listeners.scroll).toBeUndefined();
  });

  it('does not happen when the browser already refuses for every site', async () => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    await start({ choice: 'yes' });
    delete (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl;
    expect(listeners.load).toBeUndefined();
    expect(scripts()).toEqual([]);
  });

  it('happens once: a refusal is remembered', async () => {
    await start();
    listeners.scroll!.listener();
    click('#analytics-decline');
    expect(prompt().hidden).toBe(true);
    expect(change().hidden).toBe(false);
    expect(localStorage.getItem('analytics')).toBe('no');
    expect(scripts()).toEqual([]);

    listeners = {};
    change().hidden = true;
    await start();
    expect(listeners.scroll).toBeUndefined();
    expect(change().hidden).toBe(false);
    expect(scripts()).toEqual([]);
  });
});

describe('counting', () => {
  it('starts when the visitor allows it, with everything for ads turned off', async () => {
    await start();
    listeners.scroll!.listener();
    click('#analytics-allow');
    expect(localStorage.getItem('analytics')).toBe('yes');
    expect(prompt().hidden).toBe(true);
    expect(scripts().map(({ src, async }) => [src, async])).toEqual([['https://www.googletagmanager.com/gtag/js?id=G-1', true]]);
    expect(Array.isArray(tagged.dataLayer![0])).toBe(false);
    expect(commands()).toEqual([
      ['consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }],
      ['js', expect.any(Date)],
      ['config', 'G-1', { content_group: 'Full version', allow_google_signals: false, allow_ad_personalization_signals: false }],
    ]);
  });

  it('still works when the choice cannot be saved', async () => {
    await start();
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('full'); } });
    click('#analytics-allow');
    expect(scripts()).toHaveLength(1);
  });

  it('tells sections that were read from those that were only seen', async () => {
    await start({ choice: 'yes' });
    expect(change().hidden).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(events()).toEqual([['event', 'section_view', { content_id: 'work' }]]);
    // 40 words need five seconds.
    vi.advanceTimersByTime(3500);
    expect(events()).toHaveLength(1);
    vi.advanceTimersByTime(500);
    expect(events()[1]).toEqual(['event', 'section_read', { content_id: 'work' }]);

    expect(vi.getTimerCount()).toBe(1);
    measure('[data-section=about]', { top: 0, width: 100, height: 600 });
    vi.advanceTimersByTime(3000);
    expect(events().slice(2).map(([, name, about]) => [name, about])).toEqual([
      ['section_view', { content_id: 'about' }], ['section_read', { content_id: 'about' }],
    ]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('pauses while the tab is in the background', async () => {
    await start({ choice: 'yes' });
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    vi.advanceTimersByTime(60_000);
    expect(events()).toEqual([]);
    hidden.mockReturnValue(false);
    vi.advanceTimersByTime(1000);
    expect(events()).toHaveLength(1);
  });

  it('happens in the light version without the script from Google', async () => {
    await start({ choice: 'yes', light: true });
    vi.advanceTimersByTime(5000);
    expect(lightEvents()).toEqual([['page_view', null], ['section_view', 'work'], ['section_read', 'work']]);
    expect(beacon.mock.calls[0]![0]).toContain('tid=G-1&');
    expect(tagged.dataLayer).toBeUndefined();
    expect(scripts()).toEqual([]);
    expect(change().hidden).toBe(false);
  });

  it.each([true, false])('goes on in the same way when the visitor changes version (light first: %s)', async (light) => {
    await start({ choice: 'yes', light });
    document.documentElement.className = light ? '' : 'lite';
    vi.advanceTimersByTime(1000);
    change().click();
    click('#analytics-decline');
    change().click();
    click('#analytics-allow');
    vi.advanceTimersByTime(1000);
    expect(lightEvents().filter(([name]) => name === 'section_view')).toHaveLength(light ? 2 : 0);
    expect(events()).toHaveLength(light ? 0 : 2);
    expect(scripts()).toHaveLength(light ? 0 : 1);
  });
});

describe('changing the choice', () => {
  it('stops counting and removes only the cookies from Google', async () => {
    await start({ choice: 'yes' });
    for (const cookie of ['_ga=1', '_ga_ABC=2', '_gallery=3', 'my_ga=4']) document.cookie = `${cookie}; path=/`;
    change().click();
    expect(prompt().hidden).toBe(false);
    expect(document.activeElement).toBe(find('#analytics-allow'));
    click('#analytics-decline');
    expect(document.activeElement).toBe(change());
    expect(localStorage.getItem('analytics')).toBe('no');
    expect(tagged['ga-disable-G-1']).toBe(true);
    expect(document.cookie.split('; ').sort()).toEqual(['_gallery=3', 'my_ga=4']);
    vi.advanceTimersByTime(60_000);
    expect(events()).toEqual([]);
  });

  it('stops counting the light version, and removes its cookies', async () => {
    await start({ choice: 'yes', light: true });
    expect(document.cookie).toMatch(/_ga=.*_ga_light=/);
    change().click();
    click('#analytics-decline');
    expect(document.cookie).not.toMatch(/(^|; )_ga[=_]/);
    vi.advanceTimersByTime(60_000);
    expect(beacon).toHaveBeenCalledTimes(1);
  });

  it('can allow counting again, without a second download', async () => {
    await start({ choice: 'yes' });
    change().click();
    click('#analytics-decline');
    change().click();
    click('#analytics-allow');
    expect(tagged['ga-disable-G-1']).toBe(false);
    expect(scripts()).toHaveLength(1);
    vi.advanceTimersByTime(1000);
    expect(events()).toHaveLength(1);
  });

  it('counts once when the visitor allows it twice', async () => {
    await start({ choice: 'yes' });
    change().click();
    click('#analytics-allow');
    expect(vi.getTimerCount()).toBe(1);
  });
});

describe('whether a post was liked', () => {
  const question = () => find('#opinion');
  const thanks = () => find('.thanks');
  const answers = () => events().filter(([, name]) => String(name).startsWith('post_'));

  beforeEach(() => {
    document.body.insertAdjacentHTML('beforeend', `
      <section id="opinion" data-post="post-a" hidden>
        <div class="ask"><button data-opinion="post_like"></button><button data-opinion="post_dislike"></button></div>
        <div class="why" tabindex="-1" hidden><button data-reason>Too long</button><button data-reason>Too hard</button></div>
        <p class="thanks" tabindex="-1" hidden></p>
      </section>`);
  });

  it('is sent once, with thanks', async () => {
    await start({ choice: 'yes' });
    expect(question().hidden).toBe(false);
    expect(answers()).toEqual([]);
    click('[data-opinion=post_like]');
    expect(answers()).toEqual([['event', 'post_like', { content_id: 'post-a' }]]);
    expect(prompt().hidden).toBe(true);
    expect(find('.ask').hidden).toBe(true);
    expect(find('.why').hidden).toBe(true);
    expect(thanks().hidden).toBe(false);
    expect(document.activeElement).toBe(thanks());

    change().click();
    click('#analytics-allow');
    expect(answers()).toHaveLength(1);

    question().hidden = true;
    await start();
    expect(question().hidden).toBe(true);
  });

  it('is followed by the question why, when the answer is no', async () => {
    await start({ choice: 'yes' });
    click('[data-opinion=post_dislike]');
    expect(answers()).toEqual([['event', 'post_dislike', { content_id: 'post-a' }]]);
    expect(find('.ask').hidden).toBe(true);
    expect(thanks().hidden).toBe(true);
    expect(find('.why').hidden).toBe(false);
    expect(document.activeElement).toBe(find('.why'));
    click('[data-reason]:last-child');
    expect(answers().slice(1)).toEqual([['event', 'post_dislike_reason', { content_id: 'post-a', content_type: 'Too hard' }]]);
    expect(find('.why').hidden).toBe(true);
    expect(document.activeElement).toBe(thanks());
  });

  it('is asked again about another post', async () => {
    localStorage.setItem('opinion-post-b', 'yes');
    await start({ choice: 'yes' });
    expect(question().hidden).toBe(false);
  });

  it('waits for permission, and is sent once that is given', async () => {
    await start();
    expect(question().hidden).toBe(false);
    click('[data-opinion=post_like]');
    expect(tagged.dataLayer).toBeUndefined();
    expect(thanks().hidden).toBe(true);
    expect(prompt().hidden).toBe(false);
    expect(document.activeElement).toBe(find('#analytics-allow'));
    click('#analytics-allow');
    expect(answers()).toEqual([['event', 'post_like', { content_id: 'post-a' }]]);
    expect(document.activeElement).toBe(thanks());
  });

  it('is forgotten when permission is refused, and asked again if that changes', async () => {
    await start();
    click('[data-opinion=post_like]');
    click('#analytics-decline');
    expect(question().hidden).toBe(true);
    expect(tagged.dataLayer).toBeUndefined();
    expect(localStorage.getItem('opinion-post-a')).toBeNull();
    change().click();
    click('#analytics-allow');
    expect(question().hidden).toBe(false);
    expect(answers()).toEqual([]);
  });

  it('is not asked of a visitor who refused before', async () => {
    await start({ choice: 'no' });
    expect(question().hidden).toBe(true);
  });

  it('can be said in the light version', async () => {
    await start({ choice: 'yes', light: true });
    click('[data-opinion=post_like]');
    expect(lightEvents().at(-1)).toEqual(['post_like', 'post-a']);
    expect(thanks().hidden).toBe(false);
  });

  it('is still sent when it cannot be remembered', async () => {
    await start({ choice: 'yes' });
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('full'); } });
    click('[data-opinion=post_like]');
    expect(answers()).toHaveLength(1);
    expect(thanks().hidden).toBe(false);
  });
});

describe('the parts of a post', () => {
  const PARTS = [['p', 0, 600], ['h2', 900, 50], ['p', 950, 600], ['h2', 5000, 50]] as const;
  const parts = () => events().filter(([, name]) => String(name).startsWith('part_')).map(([, name, about]) => [name, about]);

  it('are counted separately, by number and heading', async () => {
    document.body.insertAdjacentHTML('beforeend', `<article><div class="text">
      <p>Words</p><h2>Why</h2><p>${'word '.repeat(39)}<b>Not a part</b></p><h2>${'x'.repeat(120)}</h2></div><p>Links</p></article>`);
    const elements = document.querySelectorAll('article > .text > *');
    PARTS.forEach(([, top, height], i) => {
      elements[i]!.id = `part-${i}`;
      measure(`#part-${i}`, { top, width: 100, height });
    });
    document.querySelector('[data-section=about]')!.remove();
    find('[data-section=work]').dataset.section = 'post-a';
    await start({ choice: 'yes' });
    vi.advanceTimersByTime(6000);
    expect(parts()).toEqual([
      ['part_view', { content_id: 'post-a', content_type: '1. Opening' }],
      ['part_read', { content_id: 'post-a', content_type: '1. Opening' }],
    ]);
    // The section is read, but the parts are not.
    expect(vi.getTimerCount()).toBe(1);

    measure('#part-0', { top: -900, width: 100, height: 600 });
    measure('#part-1', { top: 0, width: 100, height: 50 });
    measure('#part-2', { top: 50, width: 100, height: 600 });
    // The heading and 42 words need 5.375 seconds.
    vi.advanceTimersByTime(5000);
    expect(parts().slice(2)).toEqual([['part_view', { content_id: 'post-a', content_type: '2. Why' }]]);
    vi.advanceTimersByTime(500);
    expect(parts().slice(3)).toEqual([['part_read', { content_id: 'post-a', content_type: '2. Why' }]]);

    measure('#part-3', { top: 100, width: 100, height: 50 });
    vi.advanceTimersByTime(3000);
    expect(parts().at(-1)).toEqual(['part_read', { content_id: 'post-a', content_type: `3. ${'x'.repeat(97)}` }]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('opening a profile', () => {
  const opened = () => events().filter(([, name]) => name === 'profile_open');

  it('is counted only while counting is allowed', async () => {
    document.body.insertAdjacentHTML('beforeend', '<a rel="me">LinkedIn</a><a class="other">Top</a>');
    await start();
    click('a[rel=me]');
    expect(tagged.dataLayer).toBeUndefined();
    click('#analytics-allow');
    click('a.other');
    expect(opened()).toEqual([]);
    click('a[rel=me]');
    expect(opened()).toEqual([['event', 'profile_open', { content_id: 'LinkedIn' }]]);
  });
});

describe('sharing a post', () => {
  it('is counted by the place, only while counting is allowed', async () => {
    document.body.insertAdjacentHTML('beforeend', '<a data-share="LinkedIn"></a><button data-share="Copied link"></button>');
    const shared = () => events().filter(([, name]) => name === 'post_share').map(([, , about]) => about);
    await start();
    click('a[data-share]');
    expect(tagged.dataLayer).toBeUndefined();
    click('#analytics-allow');
    click('a[data-share]');
    click('button[data-share]');
    expect(shared()).toEqual([{ content_id: 'work', content_type: 'LinkedIn' }, { content_id: 'work', content_type: 'Copied link' }]);
  });
});
