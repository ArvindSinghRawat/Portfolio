/**
 * Asks whether the visit may be counted, and counts it if so. The light version is counted without
 * Google's script, which is larger than that whole page.
 */
import { createReading } from '../lib/analytics/reading';
import { find, isLight } from './dom';
import { sendToGoogle, startGoogle, stopGoogle } from './google';
import { sendLight, startLight, stopLight } from './light-google';
import { deliver, hideQuestion, onOpinion, showQuestion, type Opinion } from './opinion';
import { countWords, findParts } from './parts';

export const CHOICE_KEY = 'analytics';
const TICK_MS = 500;

const prompt = find('#analytics-prompt');
const id = prompt.dataset.id!;
const changes = document.querySelectorAll<HTMLButtonElement>('.analytics-change');
let timer: ReturnType<typeof setInterval> | undefined;
/** The button that opened the prompt, which gets the focus back. */
let opener: HTMLButtonElement | undefined;
let permitted = false;
/** True when the visit is counted without Google's script. It stays so if the visitor changes version. */
let light: boolean | undefined;
/** What the visitor thinks of the post, while it waits for permission to be counted. */
let opinion: Opinion | undefined;

function send(event: string, about: string, detail?: string): void {
  (light ? sendLight : sendToGoogle)(event, about, detail);
}

function count(): void {
  if (timer !== undefined) return;
  light ??= isLight();
  (light ? startLight : startGoogle)(id);
  const elements = [...document.querySelectorAll<HTMLElement>('[data-section]')];
  const sections = createReading(
    elements.map((element) => ({ name: element.dataset.section!, words: countWords(element.innerText) })),
  );
  const parts = findParts();
  const partsReading = createReading(parts);
  timer = setInterval(() => {
    // A tab in the background is not being read.
    if (document.hidden) return;
    const places = elements.map((element) => element.getBoundingClientRect());
    for (const { name, section } of sections.advance(places, innerHeight, TICK_MS)) send(`section_${name}`, section);
    for (const { name, section } of partsReading.advance(parts.map(({ place }) => place()), innerHeight, TICK_MS)) {
      // Only a post has parts, and the post is the page's only section.
      send(`part_${name}`, elements[0]!.dataset.section!, section);
    }
    if (sections.finished() && partsReading.finished()) clearInterval(timer);
  }, TICK_MS);
}

function stopCounting(): void {
  clearInterval(timer);
  timer = undefined;
  stopLight();
  stopGoogle(id);
}

function showChange(): void {
  for (const button of changes) button.hidden = false;
}

function sendOpinion(): void {
  if (opinion === undefined) return;
  deliver(opinion, send);
  opinion = undefined;
}

function openPrompt(button: HTMLButtonElement): void {
  opener = button;
  prompt.hidden = false;
  find('#analytics-allow').focus();
}

function choose(allowed: boolean): void {
  permitted = allowed;
  try {
    localStorage.setItem(CHOICE_KEY, allowed ? 'yes' : 'no');
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
  prompt.hidden = true;
  showChange();
  opener?.focus();
  opener = undefined;
  if (allowed) {
    count();
    showQuestion();
    sendOpinion();
  } else {
    stopCounting();
    hideQuestion();
    opinion = undefined;
  }
}

function start(): void {
  let choice: string | null;
  try {
    choice = localStorage.getItem(CHOICE_KEY);
  } catch {
    // An answer could not be remembered, and asking on every page would be a nuisance.
    return;
  }
  if (choice !== null) {
    showChange();
    permitted = choice === 'yes';
    if (permitted) {
      count();
      showQuestion();
    }
    return;
  }
  showQuestion();
  // Wait for the first scroll, so that the prompt does not cover the opening.
  const ask = (): void => {
    prompt.hidden = false;
  };
  addEventListener('scroll', ask, { once: true, passive: true });
}

find('#analytics-allow').addEventListener('click', () => choose(true));
find('#analytics-decline').addEventListener('click', () => choose(false));
for (const button of changes) {
  button.addEventListener('click', () => openPrompt(button));
}
onOpinion((answer, button) => {
  opinion = answer;
  if (!permitted) {
    openPrompt(button);
    return;
  }
  sendOpinion();
});

// Links to the profiles are what the site is meant to lead to.
for (const link of document.querySelectorAll<HTMLAnchorElement>('a[rel=me]')) {
  link.addEventListener('click', () => {
    if (timer !== undefined) send('profile_open', link.innerText);
  });
}

for (const way of document.querySelectorAll<HTMLElement>('[data-share]')) {
  way.addEventListener('click', () => {
    if (timer !== undefined) send('post_share', find('[data-section]').dataset.section!, way.dataset.share);
  });
}

// Some browsers can say "do not track me" for every site. That is an answer already.
const refused = (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
// Everything on the page comes first.
if (!refused) addEventListener('load', start, { once: true });
