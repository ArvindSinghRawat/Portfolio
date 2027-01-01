/**
 * Asks whether the visit may be counted, and counts it if so. The light version neither asks nor
 * counts, because Google's script is larger than that whole page.
 */
import { createReading } from '../lib/analytics/reading';
import { find, isLight } from './dom';
import { sendToGoogle, startGoogle, stopGoogle } from './google';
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
/** What the visitor thinks of the post, while it waits for permission to be counted. */
let opinion: Opinion | undefined;

function count(): void {
  if (timer !== undefined || isLight()) return;
  startGoogle(id);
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
    for (const { name, section } of sections.advance(places, innerHeight, TICK_MS)) sendToGoogle(`section_${name}`, section);
    for (const { name, section } of partsReading.advance(parts.map(({ place }) => place()), innerHeight, TICK_MS)) {
      // Only a post has parts, and the post is the page's only section.
      sendToGoogle(`part_${name}`, elements[0]!.dataset.section!, section);
    }
    if (sections.finished() && partsReading.finished()) clearInterval(timer);
  }, TICK_MS);
}

function stopCounting(): void {
  clearInterval(timer);
  timer = undefined;
  stopGoogle(id);
}

function showChange(): void {
  for (const button of changes) button.hidden = false;
}

function sendOpinion(): void {
  // Nothing is counted in the light version, which the visitor may have switched to meanwhile.
  if (opinion === undefined || timer === undefined) return;
  deliver(opinion, sendToGoogle);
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
    if (!isLight()) prompt.hidden = false;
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
  count();
  sendOpinion();
});

// Links to the profiles are what the site is meant to lead to.
for (const link of document.querySelectorAll<HTMLAnchorElement>('a[rel=me]')) {
  link.addEventListener('click', () => {
    if (timer !== undefined) sendToGoogle('profile_open', link.innerText);
  });
}

for (const way of document.querySelectorAll<HTMLElement>('[data-share]')) {
  way.addEventListener('click', () => {
    if (timer !== undefined) sendToGoogle('post_share', find('[data-section]').dataset.section!, way.dataset.share);
  });
}

// Some browsers can say "do not track me" for every site. That is an answer already.
const refused = (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
// Everything on the page comes first.
if (!refused) addEventListener('load', start, { once: true });
