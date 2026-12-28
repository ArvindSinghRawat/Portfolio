/** Plays the opening scene as the reader scrolls. Only the full version loads this file. */
import {
  captionOpacity, captionShift, restingClock, slowDeviceDetector, stageAt, STORY_LENGTH, storyPosition,
} from '../lib/story/progress';
import { renderScene } from '../lib/story/scene';
import { find, isLight, isWide } from './dom';

/** The moment that is shown when nothing moves. */
const STILL_SECONDS = 0.3;

export function startHero(calm: { readonly matches: boolean }): void {
  const story = find('#story');
  const scene = find<SVGSVGElement>('#scene');
  const progress = find('#story-progress');
  const captions = [...story.querySelectorAll<HTMLElement>('.caption')];
  const opening = captions[0]!;
  const tooSlow = slowDeviceDetector();
  const clock = restingClock();
  let visible = true;
  let drawn = '';

  const reserve = (wide: boolean): number =>
    wide
      ? find('#story h1').offsetHeight + innerHeight * 0.045 + 18
      : opening.offsetHeight + innerHeight * 0.035 + 6;

  const draw = (time: number): void => {
    const width = scene.clientWidth;
    const height = scene.clientHeight;
    if (!height) return;
    const box = story.getBoundingClientRect();
    const position = storyPosition(-box.top, box.height, height);
    const slow = tooSlow(time);
    const steps = calm.matches || slow;
    const stage = stageAt(position, steps);
    progress.style.transform = `scaleX(${position / STORY_LENGTH})`;

    const wide = isWide();
    const room = reserve(wide);
    const seconds = steps ? STILL_SECONDS : clock(time, position);
    const picture = [stage, seconds, width, height, wide, room].join();
    if (picture === drawn) return;
    drawn = picture;
    scene.innerHTML = renderScene({ stage, seconds, width, height, wide, reserve: room });
    // Faded captions stay readable to screen readers, but a faded button must not take focus.
    opening.classList.toggle('gone', captionOpacity(stage, 0) === 0);
    captions.forEach((caption, i) => {
      const opacity = captionOpacity(stage, i);
      caption.style.opacity = String(opacity);
      caption.style.transform = steps ? '' : `translateY(${captionShift(stage, i).toFixed(1)}px)`;
    });
  };

  const tick = (time: number): void => {
    requestAnimationFrame(tick);
    // The light version resets the captions, so the first frame after it must always be drawn.
    if (isLight()) drawn = '';
    else if (visible) draw(time);
  };

  new IntersectionObserver((entries) => {
    visible = entries.at(-1)!.isIntersecting;
  }).observe(story);
  requestAnimationFrame(tick);
}
