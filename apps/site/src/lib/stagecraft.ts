/** What the page's sequences share: the library's curves, and how a stage waits, wakes and is drawn. */
import { resolveEase } from '../../../../src/core/ease.ts';
import type { slantWipe } from '../../../../src/primitives/transition/slant-wipe.ts';
import { levelAt, type Still, type Tiles } from './tiles';

export const snap = resolveEase('snap.out');
export const glide = resolveEase('cubic.inOut');
export const travel = resolveEase('sine.inOut');
export const grow = resolveEase('quint.out');
export const even = resolveEase('linear');
export const mix = (from: number, to: number, k: number) => from + (to - from) * k;
/** The library's moves read their curves from the film they are in. Here that is the page. */
export const context = { ease: resolveEase } as unknown as Parameters<typeof slantWipe.apply>[4];
/** A move's own numbers, as the library has them. */
export const defaults = (params: Readonly<Record<string, { default?: unknown }>>) =>
  Object.fromEntries(Object.entries(params).map(([key, spec]) => [key, spec.default]));

export const all = (root: ParentNode, selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
/** Brings an element in by `k`, rising a few px. At 1 it is back to its own styles. */
export function bring(element: HTMLElement, k: number, rise = 6) {
  element.style.opacity = k >= 1 ? '' : k.toFixed(3);
  element.style.transform = k >= 1 || !rise ? '' : `translateY(${((1 - k) * rise).toFixed(2)}px)`;
}

/** What has not had its turn yet waits at this strength, so a stage is never an empty panel. */
export const DIM = 0.35;
export const wake = (element: HTMLElement, k: number) => bring(element, mix(DIM, 1, k), 0);
/** The tiles load as their stage comes near, and the sequence waits for them. */
export const drawn = (...tiles: Tiles[]) => ({
  prepare: () => Promise.all(tiles.map(each => each.load())).then(() => {}),
  ready: () => tiles.every(({ still }) => still !== null),
});

/** The height of a still's curve in each column: the middle of its brightest tiles. */
export function trace(still: Still) {
  const { columns, rows } = still;
  // A column without tiles, such as one cut by the edge, keeps the height of the one before.
  let last = rows / 2;
  return Array.from({ length: columns }, (_, column) => {
    let weight = 0;
    let sum = 0;
    for (let row = 0; row < rows; row++) {
      const bright = levelAt(still, column, row) ** 4;
      weight += bright;
      sum += bright * row;
    }
    if (weight) last = sum / weight;
    return last;
  });
}
