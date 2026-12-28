/** Starts everything that moves on the home page. */
import { isLight } from './dom';
import { fitHeadings } from './fit-headings';
import { createJourney } from './journey';
import { SLOW, SMALL_SCREEN } from '../lib/site/light-version';
import { clearCaptionStyles, onVersionChange, savedChoice, showPortrait } from './version';

const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia(SMALL_SCREEN);
const journey = createJourney(calm);
let hero: 'waiting' | 'started' | 'failed' = 'waiting';

function layOut(): void {
  fitHeadings();
  journey.plan();
}

function showVersion(): void {
  showPortrait();
  clearCaptionStyles();
  layOut();
}

async function applyVersion(): Promise<void> {
  showVersion();
  if (isLight() || hero === 'started') return;
  if (hero === 'failed') {
    // A browser does not fetch a script again after it failed on this page, so start afresh.
    location.reload();
    return;
  }
  hero = 'started';
  try {
    const { startHero } = await import('./hero');
    startHero(calm);
  } catch {
    // The animation did not arrive, perhaps because the connection dropped. Show the light
    // version for now. Its switch to the full version tries again.
    hero = 'failed';
    root.classList.add('lite');
    showVersion();
  }
}

let queued = 0;
const layOutSoon = (): void => {
  cancelAnimationFrame(queued);
  queued = requestAnimationFrame(layOut);
};

new ResizeObserver(layOutSoon).observe(document.querySelector('#page')!);
addEventListener('resize', layOutSoon);
addEventListener('scroll', journey.follow, { passive: true });
calm.addEventListener('change', journey.follow);
void document.fonts.ready.then(layOut);
onVersionChange(() => void applyVersion());

/** Changes version without saving it as the visitor's choice. */
function setLight(light: boolean): void {
  root.classList.toggle('lite', light);
  void applyVersion();
}

// A window can become too small for the pinned opening, for example when the visitor zooms in.
small.addEventListener('change', () => {
  if (small.matches && !isLight()) setLight(true);
});

// Paper has no scrolling, so the full version is printed as the light one.
let printingFull = false;
addEventListener('beforeprint', () => {
  printingFull = !isLight();
  if (printingFull) setLight(true);
});
addEventListener('afterprint', () => {
  if (printingFull) setLight(false);
  printingFull = false;
});

// A page that took this long to get here is on a slow connection or device. Spare it the
// animation, the web font's large headings and the large photo, unless the visitor chose them.
setLight(isLight() || (savedChoice() === null && performance.now() > SLOW.loadMs));
