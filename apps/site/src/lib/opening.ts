import type { Film } from '../../../../src/film/types.ts';
import { clamp } from './position.ts';

export const OPENING_SECONDS = 10;
export const EDIT = 8.44;
export const chapters = [
  { id: 'Intro', scene: 'intro.film.json', start: 0 },
  { id: 'Brief', scene: 'direction', start: 1.61 },
  { id: 'Source', scene: 'layers[0]', start: 3.28 },
  { id: 'Echo', scene: 'type/echo', start: 5.45 },
  { id: 'Title', scene: 'type/echo', start: 6.56 },
  { id: 'Edit', scene: 'type/echo', start: 8.14 },
] as const;

export const choices = [3, 4, 5, 6] as const;
export type Copies = typeof choices[number];

/** The single layer shown in Source and played on both the stage and the edit surface. */
export function introFilm(copies: Copies = 4) {
  return {
    motion: '0.5',
    title: 'Motion',
    size: [1920, 1080],
    fps: 60,
    theme: { scheme: 'dark', ui: 'zero' },
    scenes: [{
      id: 'echo',
      hold: 2,
      layers: [{
        id: 'title',
        use: 'type/echo',
        props: { text: 'Motion' },
        params: { copies, lag: 0.08 },
      }],
    }],
  } satisfies Film;
}

export function timecode(seconds: number) {
  const total = Math.round(Math.max(0, seconds) * 100);
  const pad = (value: number) => String(value).padStart(2, '0');
  return pad(Math.floor(total / 6000)) + ':' + pad(Math.floor(total / 100) % 60) + '.' + pad(total % 100);
}

/** A reversible, eased interval on the scroll clock. */
export function beat(time: number, start: number, end: number) {
  const k = clamp((time - start) / (end - start));
  return k * k * (3 - 2 * k);
}
