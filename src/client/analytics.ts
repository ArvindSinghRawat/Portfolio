/**
 * Asks whether the visit may be counted, and counts it if so. The light version neither asks nor
 * counts, because Google's script is larger than that whole page.
 */
import { createReading } from '../lib/analytics/reading';
import { find, isLight } from './dom';
import { sendToGoogle, startGoogle, stopGoogle } from './google';

export const CHOICE_KEY = 'analytics';
const TICK_MS = 500;

const prompt = find('#analytics-prompt');
const id = prompt.dataset.id!;
const changes = document.querySelectorAll<HTMLButtonElement>('.analytics-change');
let timer: ReturnType<typeof setInterval> | undefined;
/** The button that opened the prompt again, which gets the focus back. */
let opener: HTMLButtonElement | undefined;

function count(): void {
  if (timer !== undefined || isLight()) return;
  startGoogle(id);
  const elements = [...document.querySelectorAll<HTMLElement>('[data-section]')];
  const reading = createReading(
    elements.map((element) => ({
      name: element.dataset.section!,
      words: element.innerText.split(/\s+/).filter(Boolean).length,
    })),
  );
  timer = setInterval(() => {
    // A tab in the background is not being read.
    if (document.hidden) return;
    const places = elements.map((element) => element.getBoundingClientRect());
    for (const { name, section } of reading.advance(places, innerHeight, TICK_MS)) sendToGoogle(name, section);
    if (reading.finished()) clearInterval(timer);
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

function choose(allowed: boolean): void {
  try {
    localStorage.setItem(CHOICE_KEY, allowed ? 'yes' : 'no');
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
  prompt.hidden = true;
  showChange();
  opener?.focus();
  opener = undefined;
  if (allowed) count();
  else stopCounting();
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
    if (choice === 'yes') count();
    return;
  }
  // Wait for the first scroll, so that the prompt does not cover the opening.
  const ask = (): void => {
    if (!isLight()) prompt.hidden = false;
  };
  addEventListener('scroll', ask, { once: true, passive: true });
}

find('#analytics-allow').addEventListener('click', () => choose(true));
find('#analytics-decline').addEventListener('click', () => choose(false));
for (const button of changes) {
  button.addEventListener('click', () => {
    opener = button;
    prompt.hidden = false;
    find('#analytics-allow').focus();
  });
}

// Some browsers can say "do not track me" for every site. That is an answer already.
const refused = (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
// Everything on the page comes first.
if (!refused) addEventListener('load', start, { once: true });
