/** Moves one request down the page as the reader scrolls. */
import {
  planRoute, readerPosition, requestAt, routeMarkup, toneAt,
  type Band, type PageMetrics, type Route, type Tone,
} from '../lib/route/route';
import { find, isLight, isWide } from './dom';

export function measurePage(): PageMetrics {
  const page = find('#page').getBoundingClientRect();
  const arrival = find<SVGElement>('#arrival').getBoundingClientRect();
  const bands = [...document.querySelectorAll<HTMLElement>('#page > .band')].map((element): Band => {
    const box = element.getBoundingClientRect();
    return { top: box.top - page.top, bottom: box.bottom - page.top, tone: element.dataset.tone as Tone };
  });
  return {
    width: page.width,
    height: page.height,
    viewHeight: innerHeight,
    wide: isWide(),
    storyBottom: find('#story').getBoundingClientRect().bottom - page.top,
    bands,
    arrival: [arrival.right - arrival.width * 0.1, arrival.top - page.top + arrival.height * 0.82],
  };
}

export interface Journey {
  /** Measure the page again and redraw the line. */
  readonly plan: () => void;
  /** Move the request to where the reader is. */
  readonly follow: () => void;
}

export function createJourney(calm: { readonly matches: boolean }): Journey {
  const line = find<SVGSVGElement>('#route');
  const request = find<SVGSVGElement>('#request');
  let page: PageMetrics;
  let route: Route | undefined;

  const follow = (): void => {
    if (!route) return;
    // Without movement, show the finished route.
    const still = calm.matches || isLight();
    const scrolled = -find('#page').getBoundingClientRect().top;
    const at = requestAt(route, still ? Infinity : readerPosition(scrolled, page.viewHeight, page.height));
    const travelled = `${(at?.travelled ?? 0).toFixed(1)} ${(route.length + 10).toFixed(1)}`;
    for (const path of line.querySelectorAll('[data-travelled]')) path.setAttribute('stroke-dasharray', travelled);
    request.toggleAttribute('hidden', still || !at);
    if (at) {
      request.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
      request.dataset.tone = toneAt(page.bands, at.y);
    }
  };

  const plan = (): void => {
    page = measurePage();
    route = planRoute(page);
    line.style.height = `${page.height}px`;
    line.innerHTML = routeMarkup(route, page);
    follow();
  };

  return { plan, follow };
}
