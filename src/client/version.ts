/** Lets the visitor change between the full site and the light version, and remembers it. */
import { STORAGE_KEY } from '../lib/site/light-version';
import { find, isLight } from './dom';

export function showPortrait(): void {
  const portrait = find<HTMLImageElement>('#portrait');
  if (!isLight()) portrait.src = portrait.dataset.full!;
}

export function clearCaptionStyles(): void {
  for (const caption of document.querySelectorAll('.caption')) {
    caption.removeAttribute('style');
    caption.classList.remove('gone');
  }
}

/** What the visitor chose earlier, if anything. */
export function savedChoice(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function onVersionChange(changed: () => void): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>('.version-switch')) {
    button.addEventListener('click', () => {
      const light = document.documentElement.classList.toggle('lite');
      try {
        localStorage.setItem(STORAGE_KEY, light ? 'on' : 'off');
      } catch {
        // Storage is blocked: the choice lasts until the page is closed.
      }
      changed();
      button.scrollIntoView({ block: 'center' });
    });
  }
}
