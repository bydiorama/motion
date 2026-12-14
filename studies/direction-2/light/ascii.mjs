// Route C, Light · Bit: the same scene set in characters.
//
// Bit has no hue and no grey, so its light is made of type: the lightness of the gradient
// picks a character from a ramp, in the look's own mono face, on one grid of 96 by 30.
// Glass thins what stands behind it to points. The columns are filled with their own
// numbers. The cut retypes the screen from the top, line by line.
//
// Everything moves in whole characters and whole steps: nothing eases and nothing fades.
// Edit here: the grid, the ramp, the boxes and the order of events.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { film, layer } from '@bydiorama/motion/build';
import { displayType, face, faceCss, filmTheme, monoType, themes } from '../themes.mjs';
import { press } from '../lib/raster.mjs';
import { counter, css, px } from '../lib/film.mjs';
import { clamp, hash, smooth } from '../lib/cells.mjs';
import { launch } from '../../../src/cli/browser.ts';

const W = 1920, H = 1080, FPS = 60, RATE = 30, STEP = 15; // 30 pictures a second; the pattern itself moves 15 times a second
const CW = 20, CH = 36, COLS = W / CW, ROWS = H / CH, RAMP = ' .:-=+*#%@';
const words = ['Brand.', 'Product.', 'Motion.'], shots = [1560, 2352, 2016, 3720, 2832], highlight = 3;
const CUT = 3, SWEEP = 0.6, SCENE = CUT + SWEEP, COUNT = 2.35;
const look = themes.bit;

// Boxes in characters: column, row, width, height.
const tiles = [[0, 0, 37, 24], [30, 4, 36, 27], [59, 0, 37, 22]], GLASS = 1;
const sheet = [2, 1, 64, 13], most = 24;
const columns = shots.map((v, i) => { const h = Math.round((v / Math.max(...shots)) * most); return [1 + i * 19, ROWS - h, 18, h]; });
const inside = ([x, y, w, h], c, r) => c >= x && c < x + w && r >= y && r < y + h;
const border = ([x, y, w, h], c, r) => { const v = c === x || c === x + w - 1, e = r === y || r === y + h - 1; return v && e ? '+' : e ? '-' : v ? '|' : ''; };

/** The light behind the characters, 0..1: two bent forms, bright on their edge and long behind it. */
function light(c, r, t) {
  const x = ((c + 0.5) * CW - W / 2) / 960, y = (H / 2 - (r + 0.5) * CH) / 960, a = -0.62;
  const u = x * Math.cos(a) - y * Math.sin(a), v = x * Math.sin(a) + y * Math.cos(a);
  let l = 0;
  for (const [off, phase, amp, top] of [[0.5, 0.4, 0.3, 1.06], [-0.16, 2.1, 0.26, 1.06]]) {
    const f = v + off - amp * Math.sin(1.9 * u + 0.4 * t + phase) - 0.07 * Math.sin(3.7 * u - 0.3 * t + 2 * phase);
    if (f > 0) l = top * Math.exp(-f * 2.6);
    else l *= 1 - 0.9 * Math.exp(f * 4);
  }
  return l;
}
const glyph = (l) => RAMP[Math.max(1, Math.min(RAMP.length - 1, Math.round(l * (RAMP.length - 1))))];
const CREST = 0.86; // above this a character is printed in reverse: the brightest a one-bit screen can be
const noise = (c, r, k) => RAMP[1 + Math.floor(hash(c * 3.1 + k * 17.7, r * 5.3 + k) * 9)];

// ---- type: sizes first, so the characters can leave room for it
const P = await press(look);
const natural = await P.measure(words.map((w) => `<div style="${displayType(look, 100)}">${w}</div>`));
await P.close();
const size = Math.floor(Math.min(...[540, 660, 560].map((r, i) => (r / natural[i]) * 100)));
const left = [2, 32, 67].map((c) => c * CW), foot = [23, 30, 21].map((r) => r * CH - 22);
const room = words.map((w, i) => { const x = i ? left[i] / CW - 1 : 0, top = Math.floor((foot[i] - size * 1.3) / CH); return [x, top, Math.ceil(((natural[i] * size) / 100) / CW) + 3, Math.round(foot[i] / CH) - top + 1]; });

/** A cell of the first scene: a character, and whether it is printed in reverse. */
function first(c, r, t) {
  const step = Math.floor(t * STEP) / STEP, l = light(c, r, step * 1.5);
  // Tiles are typed downwards, the glass from its foot up.
  const typed = (k, at, rate) => (k === GLASS ? ROWS - r : r) - (t - at) * rate;
  let ch = ' ', flip = false;
  for (const k of [0, 2]) {
    const behind = typed(k, 0.04 + k * 0.11, 42);
    if (!inside(tiles[k], c, r) || behind > 0) continue;
    ch = behind > -2 ? noise(c, r, Math.floor(t * STEP)) : glyph(l); flip = behind <= -2 && l > CREST;
    if (t > 0.6 + k * 0.1 && inside(room[k], c, r)) { ch = ' '; flip = false; }
  }
  const behind = typed(GLASS, 0.34, 46);
  if (inside(tiles[GLASS], c, r) && behind <= 0) {
    const edge = border(tiles[GLASS], c, r);
    flip = false;
    ch = edge || (behind > -2 ? noise(c, r, 3) : ch === ' ' ? ' ' : l > 0.55 ? ':' : '.');
    if (!edge && inside(room[GLASS], c, r)) ch = ' ';
  }
  return [ch, flip];
}
/** A cell of the second: columns made of their own numbers, and the sheet for the count. */
function second(c, r, t) {
  let ch = ' ', flip = false;
  for (const [k, box] of columns.entries()) {
    const up = Math.floor(clamp((t + 0.34 - 0.07 * k) / 0.6) * box[3]), now = [box[0], ROWS - up, box[2], up];
    if (!inside(now, c, r)) continue;
    const digits = String(shots[k]), roll = Math.floor(Math.max(0, t) * 6);
    ch = digits[(((c - box[0] + (r - ROWS) * 1 + roll) % 4) + 4) % 4];
    if (r === ROWS - up && up < box[3]) ch = '#';
    flip = k === highlight;
    if (t > 0.3 + 0.07 * k && r >= ROWS - 4) ch = ' ';
  }
  if (inside(sheet, c, r)) {
    const edge = border(sheet, c, r);
    ch = edge || (ch === ' ' ? ' ' : ':');
    flip = false;
  }
  return [ch, flip];
}

// ---- the pictures: drawn with the face itself, one character to a cell
const dir = new URL('./light/bit/', import.meta.url), pad = (i) => String(i).padStart(3, '0');
export const pictures = { first, second, COLS, ROWS };
if (!process.env.KEEP_FRAMES) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const browser = await launch(), page = await browser.newPage();
  await page.setContent(`<!doctype html><style>${faceCss(look)}</style><canvas width="${W}" height="${H}"></canvas><p style="font:500 20px 'Martian Mono'">a</p>`);
  await page.evaluate(async ([w, h, cw, ch]) => {
    await Promise.all([...document.fonts].map((f) => f.load()));
    const g = document.querySelector('canvas').getContext('2d'), tiles = new Map();
    // Each character once, centred in its cell, in white and in reverse.
    const cut = (key) => {
      if (!tiles.has(key)) {
        const c = new OffscreenCanvas(cw, ch), x = c.getContext('2d');
        x.font = `600 31px "Martian Mono"`; x.fontStretch = 'condensed'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
        if (key[1] === '1') { x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, cw, ch); }
        x.fillStyle = key[1] === '1' ? '#000000' : '#FFFFFF'; x.fillText(key[0], cw / 2, ch * 0.76);
        tiles.set(key, c);
      }
      return tiles.get(key);
    };
    window.draw = async (rows, clear) => {
      g.clearRect(0, 0, w, h);
      rows.forEach((row, r) => {
        if (row === null) return;
        g.fillStyle = '#000000'; g.fillRect(0, r * ch, w, ch);
        for (let c = 0; c < row.length / 2; c++) { const key = row.slice(c * 2, c * 2 + 2); if (key !== ' 0') g.drawImage(cut(key), c * cw, r * ch); }
      });
      return document.querySelector('canvas').toDataURL('image/png').slice(22);
    };
  }, [W, H, CW, CH]);
  const line = (cell, r, t) => Array.from({ length: COLS }, (_, c) => { const [ch, flip] = cell(c, r, t); return ch + (flip ? '1' : '0'); }).join('');
  const save = async (file, rows) => writeFileSync(new URL(file + '.png', dir), Buffer.from(await page.evaluate((r) => window.draw(r), rows), 'base64'));
  const all = Array.from({ length: ROWS }, (_, r) => r), n = (s) => Math.floor(s * RATE + 1e-6);
  for (let i = 0; i < n(SCENE); i++) await save(`one-${pad(i)}`, all.map((r) => line(first, r, i / RATE)));
  for (let i = 0; i < n(COUNT); i++) await save(`two-${pad(i)}`, all.map((r) => line(second, r, i / RATE)));
  // The cut: a head of loose characters runs down the screen; what it has passed is the next scene.
  for (let i = 0; i < n(SWEEP); i++) {
    const t = i / RATE, head = ((i + 1) / n(SWEEP)) * (ROWS + 4);
    await save(`cut-${pad(i)}`, all.map((r) => {
      const past = head - r;
      if (past <= 0) return null;
      const next = line(second, r, t - SWEEP);
      if (past > 4) return next;
      return Array.from({ length: COLS }, (_, c) => (hash(c, r + i * 7) < past / 4 ? next.slice(c * 2, c * 2 + 2) : noise(c, r, i) + '0')).join('');
    }));
  }
  await browser.close();
}

// ---- the film
const frames = (id, file, length, more = {}) => layer(id, 'el/frames', { props: { src: `light/bit/${file}-%03d.png` }, params: { first: 0, last: Math.floor(length * RATE + 1e-6) - 1, fps: RATE, width: W }, place: px(0, 0), ...more });
const snap = { move: 'fade', duration: 0.01, ease: 'linear' };
/** Typed: one letter at a time, each the whole word with its other letters hidden. */
const typed = (id, text, at, place, style, rate = 0.05) => [...text].map((ch, i) => layer(`${id}-${i}`, 'el/html', {
  at: +(at + i * rate).toFixed(3), enter: snap, place, style: { align: 'left', css: style },
  props: { html: [...text].map((c, j) => (j === i ? c : `<span style="visibility:hidden">${c}</span>`)).join('') },
}));
const big = { ...css(displayType(look, size, { leading: 0.9 })), color: look.ink };

export default film({
  title: 'Light · Craft blocks · Bit, in characters',
  size: [W, H], fps: FPS, poster: 2.6, theme: filmTheme(look),
  scenes: [
    {
      id: 'blocks', length: SCENE, background: 'sunken', intent: 'Two tiles of light and a sheet of glass, set in characters; the cut retypes the screen line by line.',
      layers: [
        face(look), frames('field', 'one', SCENE),
        ...words.flatMap((w, i) => [
          ...typed('word-' + (i + 1), w, 0.9 + i * 0.2, px(left[i], foot[i], 'bottom-left'), big),
          layer('mark-' + (i + 1), 'el/text', { at: 0.85 + i * 0.2, enter: snap, props: { text: `${i + 1}/3` }, place: px(left[i] + 4, foot[i] - size * 0.98, 'bottom-left'), style: { css: { ...css(monoType(look, 44, { leading: 1 })), color: look.ink } } }),
        ]),
        frames('cut', 'cut', SWEEP, { at: CUT }),
      ],
    },
    {
      id: 'numbers', length: COUNT, background: 'sunken', intent: 'The count on its sheet, over five columns filled with their own numbers.',
      layers: [
        face(look), frames('field-2', 'two', COUNT),
        ...counter('count', 12480, { empty: true, hard: true, at: 0.2, stagger: 0.09, place: px(sheet[0] * CW + 34, sheet[1] * CH + 26), color: look.ink, style: css(displayType(look, 326)) }),
        ...typed('unit', 'frames', 0.75, px(sheet[0] * CW + 44, (sheet[1] + sheet[3]) * CH - 42, 'bottom-left'), { ...css(monoType(look, 56, { leading: 1 })), color: look.ink }),
        ...shots.map((v, k) => layer('shot-' + (k + 1), 'el/html', {
          at: +(0.34 + 0.07 * k).toFixed(3), props: { html: `<div style="${monoType(look, 60, { leading: 1.1 })};color:${k === highlight ? look.ground : look.ink}">${v.toLocaleString('en-US')}</div><div style="${monoType(look, 36, { leading: 1.2 })};color:${k === highlight ? look.ground : look.ink}">Shot ${k + 1}</div>` },
          enter: snap, place: px(columns[k][0] * CW + 14, H - 14, 'bottom-left'), style: { align: 'left' },
        })),
      ],
    },
  ],
});
