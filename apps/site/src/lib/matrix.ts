import { beat, EDIT, OPENING_SECONDS } from './opening.ts';
import { clamp } from './position.ts';

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const { abs, sqrt } = Math;
// A turn sampled to less than a tenth of a degree. Share it across all cells and frames.
const turn = 4096 / (2 * Math.PI);
const sine = Float32Array.from({ length: 4096 }, (_, i) => Math.sin(i / turn));
const sin = (a: number) => sine[Math.round(a * turn) & 4095];
const cos = (a: number) => sin(a + Math.PI / 2);

// The low end meets the page ground. Only a narrow crest reaches ice white.
const inks = [
  [12, 13, 16], [17, 19, 40], [24, 28, 79], [34, 45, 154],
  [52, 73, 226], [91, 119, 251], [163, 184, 255], [238, 246, 255],
];
// Use the browser's own channel order to pack RGBA once. One write per cell, even on a fast scrub.
const rgba = new Uint8ClampedArray(256 * 4);
export const palette = new Uint32Array(rgba.buffer);
for (let i = 0; i < 256; i++) {
  const level = i / 255 * (inks.length - 1);
  const a = Math.min(inks.length - 2, Math.floor(level));
  for (let k = 0; k < 3; k++) rgba[i * 4 + k] = mix(inks[a][k], inks[a + 1][k], level - a);
  rgba[i * 4 + 3] = 255;
}

export const cellPitch = (height: number, phone: boolean) => Math.max(phone ? 5 : 8, Math.round(height / 128));

/** Signed distance from the crest controls the sheet, its bright rim and the returning face. */
export function lightFold(x: number, y: number, d: number, phase: number, row: number, col: number,
  wave: number, fold: number) {
  const face = .5 + .5 * sin(3 * x + y - phase);
  const sheet = clamp(1 - abs(d) * (1.84 + .43 * fold));
  const rim = clamp(1 - abs(d - .13 * wave) * 7);
  const back = clamp(1 - abs(d + .265 - .18 * fold) * 5);
  const weave = sin(36 * x + 13 * y + wave * 4 + phase);
  const ribs = .5 + .5 * cos(39 * d - phase * 2 + fold * 3);
  const glint = .07 * ((row + col) % 2 - .5);
  return sheet * (.48 + .21 * face + .21 * ribs * weave + glint)
    + .46 * rim * rim * (.24 + .76 * face) + .31 * back * (.65 + .35 * weave);
}

interface Layout {
  phone: boolean;
  textTop: number;
  preview: { x: number; y: number; width: number; height: number };
}

/** One folded loop in stage coordinates. Move its centre and change its curvature
 * and aperture, never its lattice. The same surface lands in the measured Edit box. */
export function ribbon(image: Pick<ImageData, 'width' | 'height' | 'data'>, layout: Layout, time: number, idle: number, replay: number) {
  const { phone, textTop, preview: box } = layout;
  const { width, height, data } = image;
  const pixels = new Uint32Array(data.buffer, data.byteOffset, width * height);
  const unfold = beat(time, .16, 1.8);
  const curl = beat(time, 2.26, 3.91);
  const open = beat(time, 4.27, 5.79);
  const land = beat(time, 6, 7.07);
  const shrink = beat(time, 7.42, EDIT);
  // Keep the entire idle phase when the user takes over, however long they waited.
  // Decelerate to zero through the contraction and the final hold.
  const coast = Math.max(0, time - 7.42);
  const clock = time - .5 * coast * coast / (OPENING_SECONDS - 7.42);
  const phase = idle + clock * 1.16 + 1.4 * unfold + 1.7 * curl + 2.65 * open + replay * 1.5;
  const cx = mix(mix(mix(phone ? .6 : .81, .5, unfold), phone ? 1.14 : .93, curl), .5, open);
  const cy = mix(mix(phone ? textTop * .35 : .31, .412, unfold), phone ? .43 : .42, open);
  const rx = mix(mix(mix(phone ? .36 : .179, .62, unfold), .213, curl), .516, open);
  const ry = mix(mix(mix(phone ? textTop * .4 : .31, .345, unfold), .47, curl), .354, open);
  const twist = mix(mix(.39, .16, unfold), .42, curl) - .32 * open;
  const lean = mix(-.31, .31, unfold) - .18 * curl + .16 * sin(phase * .7);
  const light = 1.04 - .46 * open + .19 * land - .11 * shrink + .2 * replay;

  // The travelling sine displaces the spine. A second, slower turn folds the
  // near edge over the far edge. The light follows the changing face of the fold.
  const source = phone ? beat(time, 2.67, 3.37) * (1 - beat(time, 5, 5.55)) : 0;
  const titleY = mix(.21, .43, beat(time, 4.33, 5.18));
  const scaleX = 1 / mix(1, box.width, shrink);
  const scaleY = 1 / mix(1, box.height, shrink);
  for (let row = 0; row < height; row++) {
    const v = ((row + .5) / height - box.y * shrink) * scaleY;
    const dy = (v - mix(cy, .5, shrink)) / ry;
    const bend = twist * sin(3.1 * dy + phase);
    const floor = 1 - beat(v, .71 + .22 * shrink, .89 + .12 * shrink);
    const above = 1 - beat(v, textTop * .72, textTop);
    const protect = source * (1 - beat(abs(v - titleY), .067, .163));
    for (let col = 0; col < width; col++) {
      const u = ((col + .5) / width - box.x * shrink) * scaleX;
      const dx = (u - cx) / rx;
      const x = dx + bend;
      const y = dy + dx * lean + (.18 - .09 * open) * sin(4.6 * dx - phase * 1.7 + dy);
      let value = 0;
      const r = sqrt(x * x + y * y);
      if (r < 1.94 && floor > 0) {
        const wave = sin(4 * x + 2 * y - phase * 1.6);
        const fold = cos(4 * y - 2 * x + phase * .94);
        const d = r - 1 + .094 * wave + .07 * fold;
        value = lightFold(x, y, d, phase, row, col, wave, fold);
        const quiet = phone ? above : beat(u, .535, .67);
        const text = beat(abs(v - .43), .08, .23);
        const clear = mix(mix(quiet, text, unfold), beat(u, .5, .82), curl);
        value *= light * floor * mix(clear, beat(r, .56, .96), open);
        if (protect) value *= 1 - protect * (1 - beat(abs(u - .5), .37, .5));
        if (shrink) value *= mix(1, beat(Math.min(u, 1 - u, v, 1 - v), 0, .08), beat(shrink, 0, .22));
      }
      pixels[row * width + col] = palette[Math.round(255 * clamp(value))];
    }
  }
}

export function createMatrix(field: HTMLElement, toggle: HTMLButtonElement) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  let cells: ImageData | undefined;
  let layout: Layout;
  let idle = 0;
  let time = 0;
  let paused = false;
  let last = 0;
  let timer = 0;
  function paint(replay = 0) {
    if (!cells || !ctx) return;
    ribbon(cells, layout, time, idle, replay);
    ctx.putImageData(cells, 0, 0);
  }
  const tick = () => {
    const now = performance.now();
    idle += Math.min(80, now - last) / 1000;
    last = now;
    paint();
    timer = window.setTimeout(tick, 40);
  };
  const sync = () => {
    const on = !!cells && time === 0 && !paused && !document.hidden && !document.querySelector('[data-menu][aria-expanded=true]');
    if (Boolean(timer) === on) return;
    clearTimeout(timer);
    timer = 0;
    if (on) {
      last = performance.now();
      timer = window.setTimeout(tick, 40);
    }
  };
  toggle.addEventListener('click', () => {
    paused = !paused;
    toggle.querySelector('span')!.textContent = paused ? 'Resume grid' : 'Pause grid';
    toggle.toggleAttribute('data-paused', paused);
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  const menu = document.querySelector('[data-menu]');
  if (menu) new MutationObserver(sync).observe(menu, { attributes: true, attributeFilter: ['aria-expanded'] });
  return {
    measure(pin: boolean, screen: HTMLElement, phone: boolean, scene: HTMLElement) {
      toggle.hidden = !pin || !ctx;
      if (!pin || !ctx) {
        cells = undefined;
        canvas.remove();
        sync();
        return;
      }
      const stage = field.getBoundingClientRect();
      const cut = screen.getBoundingClientRect();
      const pitch = cellPitch(stage.height, phone);
      canvas.width = Math.ceil(stage.width / pitch);
      canvas.height = Math.ceil(stage.height / pitch);
      const w = canvas.width * pitch;
      const h = canvas.height * pitch;
      layout = {
        phone,
        textTop: Math.min(.42, (scene.getBoundingClientRect().top - stage.top) / h),
        preview: { x: (cut.left - stage.left) / w, y: (cut.top - stage.top) / h, width: cut.width / w, height: cut.height / h },
      };
      field.style.setProperty('--pitch', pitch + 'px');
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      cells = ctx.createImageData(canvas.width, canvas.height);
      field.append(canvas);
    },
    seek(t: number, replaying: boolean) {
      time = t;
      sync();
      if (!replaying) paint();
    },
    replay: paint,
  };
}
