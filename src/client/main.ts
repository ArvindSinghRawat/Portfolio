/** Starts everything that moves on the home page. */
import { isLight } from './dom';
import { fitHeadings } from './fit-headings';
import { createJourney } from './journey';
import { clearCaptionStyles, onVersionChange, showPortrait } from './version';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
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
    document.documentElement.classList.add('lite');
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
void applyVersion();
