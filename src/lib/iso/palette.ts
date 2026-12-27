/** Colours for the drawings. Keep in step with src/styles/tokens.css. */

export interface Finish {
  readonly top: string;
  readonly left: string;
  readonly right: string;
  /** Windows and other details. */
  readonly detail: string;
}

export const INK = '#1b1110';
export const VERMILION = '#ff5a36';
export const PINK = '#ffe1d8';
export const COBALT = '#2b45ff';

export const FINISH = {
  paper: { top: '#fff', left: PINK, right: INK, detail: VERMILION },
  packet: { top: '#8d9dff', left: COBALT, right: '#1525a6', detail: '#8d9dff' },
  paperPacket: { top: '#fff', left: PINK, right: INK, detail: '#fff' },
  failed: { top: '#6a2a1c', left: '#4a1c12', right: INK, detail: '#6a2a1c' },
  shared: { top: '#ff9b83', left: VERMILION, right: '#b92f10', detail: '#ff9b83' },
  clay: { top: '#fff', left: '#ffb7a3', right: VERMILION, detail: INK },
  belt: { top: '#4a2a24', left: '#ff8f75', right: VERMILION, detail: '#4a2a24' },
  queue: { top: INK, left: PINK, right: INK, detail: INK },
} as const satisfies Record<string, Finish>;

export const SHADOW = {
  onVermilion: '#d93c18',
  onPink: '#ffb7a3',
  onCobalt: '#1b2fc4',
  onInk: '#000',
} as const;
