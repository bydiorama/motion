/** Draw in the proportions of the original artwork, on the opening's fixed square lattice.
 * Light is measured in ink stops. Dither is anchored to the lattice, even as the light moves. */
import { threshold } from './band';
import { clamp } from './position';
import { type Cell, surface } from './tiles';

function ramp(...inks: number[]) {
  const rgba = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const level = i / 255 * (inks.length - 1);
    const stop = Math.min(inks.length - 2, Math.floor(level));
    for (let k = 0; k < 3; k++) {
      const shift = 16 - k * 8;
      const a = inks[stop] >> shift & 255;
      const b = inks[stop + 1] >> shift & 255;
      rgba[i * 4 + k] = a + (b - a) * (level - stop);
    }
    rgba[i * 4 + 3] = 255;
  }
  return new Uint32Array(rgba.buffer);
}

const blues = [0x141330, 0x1e1e61, 0x2730aa, 0x334ae5, 0x5b77fb, 0xa1b5ff, 0xe6ecff];
export const blue = ramp(0x0c0d10, ...blues);
export const curve = ramp(0x0f1117, ...blues);
export const violet = ramp(0x100f17, 0x191530, 0x2b2264, 0x3d3093, 0x5748cb, 0x786bf2, 0xa69eff, 0xd3ccff);
export const amber = ramp(0x15120d, 0x301e0c, 0x623509, 0x955007, 0xca7312, 0xeea040, 0xffca80, 0xffe6bc);
export const cyan = ramp(0x0c1417, 0x0e2730, 0x0e4b5d, 0x0b6c86, 0x1b92b2, 0x58bfda, 0x9ee1f1, 0xd2f1f8);
export const copper = ramp(0x0c0d10, 0x301811, 0x642914, 0x9d411a, 0xcb5f2a, 0xec9460, 0xffc39c, 0xfff1de);

export const glow = (d: number) => Math.exp(-d * d);

/** Break up the shoulders before the core. A soft threshold keeps passing light continuous. */
export function scatter({ col, row }: Cell, light: number, grain = 1) {
  const at = threshold(col, row);
  const grainAt = threshold(col + (row >> 2), row + (col >> 2));
  const coverage = clamp(4 * (light / 2.4 - at) + .5) * clamp(light * 5);
  const level = Math.max(light, 1.65) + grain * (.5 - grainAt) * 1.32;
  return (.26 * light + coverage * (level - .26 * light)) / 7;
}

export const panel = (colors: Uint32Array) => ({ colors, aspect: 1250 / 740 });

/** The quiet brief and bright export bookend a run of falling type. */
export function workbench(stage: HTMLElement, index: number) {
  return surface(stage, (cell, t) => {
    const { u, v } = cell;
    const front = 1.7 * t - u - .18 * v;
    const pass = clamp(1 - Math.abs(front - .15) * 5);
    let light: number;
    if (index === 1) {
      const drop = Math.max(0, v - pass * .05);
      const centre = .54 - .087 * Math.sin(Math.PI * drop) - .032 * drop;
      light = 2.29 * glow((u - centre) / .052) + 1.04 * glow((u - centre) / .19)
        + 1.32 * glow((u - .012 - .39 * drop ** 1.5) / .049)
        + 2.63 * glow((u - .894 - .045 * Math.sin(Math.PI * drop)) / .072)
        + 1.14 * glow((u - .55 - .34 * drop ** 1.4) / .076);
    } else {
      const d = v - (.919 - .563 * u + .012 * u * u + .488 * u ** 3) + .012 * pass;
      light = 1.02 * glow(d / .17) + 2.31 * glow(d / .039);
      if (index === 2) light += 2.84 * glow(d / .106) + 2.31 * glow(d / .032);
    }
    return scatter(cell, light * (.58 + .42 * clamp(front * 3)) + pass, 1.24);
  }, { colors: blue, aspect: 796 / 600 });
}

/** A thin inside edge, behind the edit pane. Light follows the handle and the rewrite. */
export function direction(stage: HTMLElement) {
  return surface(stage, (cell, t) => {
    const { u, v } = cell;
    const pass = glow((v - 1.5 * t + .25) / .14);
    const edge = .62 + .29 * Math.exp(-4 * (v - .15)) + .014 * pass;
    const d = edge - u;
    const rim = (4.6 * glow((d - .025) / .046) + 2.8 * glow((d - .067) / .116))
      * glow((v - .38) / .4) * clamp((.98 - u) * 9);
    const haze = 1.1 * glow((u - .86) / .085) + .23 * glow((v - .91) / .18);
    return scatter(cell, rim * (1 + pass * .24) + haze);
  }, { colors: blue, aspect: 2524 / 1084, position: 'start' });
}
