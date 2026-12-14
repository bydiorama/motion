// The square lattice of the site, for film frames. Sizes follow
// apps/site/src/lib/matrix.ts `cellPitch` (1/128 of the height, 8 px at 1080) with
// its 1 px gutter; order, scatter and the band come from band.ts and grounds.ts.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const threshold = (col, row) => BAYER[(row & 3) * 4 + (col & 3)];
/** The same order over 8 x 8 cells: 64 steps of tone where 4 x 4 has 16. */
export const threshold64 = (col, row) => threshold(col, row) - 0.5 / 16 + [0, 2, 3, 1][((row >> 2) & 1) * 2 + ((col >> 2) & 1)] / 64 + 0.5 / 64;
export const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
export const mix = (a, b, k) => a + (b - a) * k;
export const glow = (d) => Math.exp(-d * d);
export const smooth = (k) => { const x = clamp(k); return x * x * (3 - 2 * x); };
export const expoInOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 2 ** (20 * x - 10) / 2 : (2 - 2 ** (10 - 20 * x)) / 2);
export const expoOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - 2 ** (-10 * x));

/** grounds.ts: break up the shoulders before the core. Light in, 0..1 of the ramp out. */
export function scatter(col, row, light, grain = 1) {
  const at = threshold(col, row);
  const grainAt = threshold(col + (row >> 2), row + (col >> 2));
  const coverage = clamp(4 * (light / 2.4 - at) + 0.5) * clamp(light * 5);
  const level = Math.max(light, 1.65) + grain * (0.5 - grainAt) * 1.32;
  return (0.26 * light + coverage * (level - 0.26 * light)) / 7;
}

// band.ts, unchanged.
export const SLOPE = 0.292;
export const MIX = 9;
export const REACH = 13;
export const arrived = (distance, at) => at < 0.5 + distance / (MIX * 2);
export function bandCentre(progress, columns, rows) {
  const clear = (SLOPE * rows) / 2 + REACH;
  return columns + clear - progress * (columns + 2 * clear);
}

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** `steps` colours along a ramp of inks. */
export function ramp(inks, steps) {
  const c = inks.map(rgb);
  return Array.from({ length: steps }, (_, i) => {
    const at = (i / (steps - 1)) * (c.length - 1), a = Math.min(c.length - 2, Math.floor(at));
    return c[a].map((v, k) => Math.round(mix(v, c[a + 1][k], at - a)));
  });
}

/** band.ts `tileLevel`: 0 is no tile, 1 to 4 light the crest. */
export function tileLevel(distance, at) {
  const lit = 0.8 * Math.exp(-((distance / 7.5) ** 2));
  if (at >= lit) return 0;
  return lit > 0.66 ? 4 : lit > 0.5 ? 3 : lit > 0.25 ? 2 : 1;
}
export const cubicInOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
export const linear = (x) => clamp(x);
/** A repeatable 0..1 for a cell. */
export const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** When a rising curve passes each share, read at 512 steps. */
export const inverse = (fn) => {
  const at = Float32Array.from({ length: 512 }, (_, i) => {
    let lo = 0, hi = 1;
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (fn(m) < i / 511) lo = m; else hi = m; }
    return lo;
  });
  return (share) => at[Math.round(clamp(share) * 511)];
};
