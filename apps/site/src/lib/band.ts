/**
 * The page's one transition: a slanted band of dithered square tiles that carries what is new
 * from right to left. The numbers are measured from the approved Brand still. The Brand sweep
 * and the hand-over's leading edge both draw it.
 */

/** 4×4 ordered dither: the share of a cell's neighbourhood that fills before the cell does. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(value => (value + 0.5) / 16);
export const threshold = (column: number, row: number) => BAYER[(row & 3) * 4 + (column & 3)];

/** Cells the band moves left for each row down. */
export const SLOPE = 0.292;
/** A tile's edge as a share of its cell. */
export const TILE = 5 / 7;
/** How far from the band's centre the old and new grounds mix, in cells. */
export const MIX = 9;
/** How far from the centre a tile can still be lit, in cells. */
export const REACH = 13;

/** Whether the new ground has reached a cell, `distance` cells right of the band's centre. */
export const arrived = (distance: number, at: number) => at < 0.5 + distance / (MIX * 2);

/** The level of the tile on a cell: 0 is none, 1 to 4 are the stylesheet's `--band-1` to `--band-4`. */
export function tileLevel(distance: number, at: number) {
  const glow = 0.8 * Math.exp(-((distance / 7.5) ** 2));
  if (at >= glow) return 0;
  return glow > 0.66 ? 4 : glow > 0.5 ? 3 : glow > 0.25 ? 2 : 1;
}

/** The band's centre at mid-height for a sweep's progress, from just off the right to just off the left. */
export function bandCentre(progress: number, columns: number, rows: number) {
  const clear = (SLOPE * rows) / 2 + REACH;
  return columns + clear - progress * (columns + 2 * clear);
}
