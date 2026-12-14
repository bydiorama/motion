// Bento Reel in Print. The content is a study of one word and its figures, so the film is one
// sheet cut three ways: six tiles, edge to edge on one level, and each cut gives the big tile
// to another fact (the word, the frames in a loop, the seconds). The loop has no seam.
//
// Edit here: `cuts` (where each tile stands, its sheet, its copy). How a theme prints is in kit.mjs.
import { clamp, path, print, smooth } from './kit.mjs';

const LOOP = 8.1, HOLD = 2.2, SWAP = 0.5, TAU = 2 * Math.PI;
// a tile: [column, row, columns, rows] on a 4 × 3 sheet; label; value
const cuts = [
  { word: { at: [0, 0, 3, 2], label: 'Motion study', value: 'ferro' }, detail: { at: [3, 0, 1, 1], label: 'Detail', value: 'Phase shift' }, palette: { at: [3, 1, 1, 2], label: 'Palette', value: 'Accent' }, figure: { at: [0, 2, 1, 1], label: 'Frames per second', value: '30' }, motion: { at: [1, 2, 1, 1], label: 'Motion', value: 'Fold' }, signal: { at: [2, 2, 1, 1], label: 'Playback', value: 'Looping' } },
  { figure: { at: [1, 1, 3, 2], label: 'Frames per loop', value: '243' }, palette: { at: [0, 1, 1, 2], label: 'Palette', value: 'Inverse' }, word: { at: [0, 0, 1, 1], label: 'Motion study', value: 'ferro' }, motion: { at: [1, 0, 1, 1], label: 'Motion', value: 'Bands' }, detail: { at: [2, 0, 1, 1], label: 'Detail', value: 'Phase shift' }, signal: { at: [3, 0, 1, 1], label: 'Signal', value: 'One word' } },
  { figure: { at: [1, 0, 2, 2], label: 'Seconds', value: '8.1' }, motion: { at: [0, 0, 1, 3], label: 'Motion', value: 'Interference' }, palette: { at: [3, 0, 1, 1], label: 'Palette', value: 'Surface' }, detail: { at: [3, 1, 1, 1], label: 'Detail', value: 'Phase shift' }, signal: { at: [1, 2, 2, 1], label: 'Phase', value: 'Continuous' }, word: { at: [3, 2, 1, 1], label: 'Motion study', value: 'ferro' } },
];
/** The sheet of each tile, cut by cut. Palette always wears the colour it names; `i` is the first sheet with its ink and ground exchanged. */
const sheets = {
  page: [{ word: 'b', detail: 'd', palette: 'c', figure: 'a', motion: 'c', signal: 'd' }, { figure: 'c', palette: 'i', word: 'a', motion: 'b', detail: 'd', signal: 'b' }, { figure: 'd', motion: 'c', palette: 'a', detail: 'c', signal: 'b', word: 'd' }],
  hockney: [{ word: 'a', detail: 'c', palette: 'b', figure: 'd', motion: 'b', signal: 'c' }, { figure: 'b', palette: 'a', word: 'c', motion: 'a', detail: 'd', signal: 'a' }, { figure: 'c', motion: 'a', palette: 'd', detail: 'a', signal: 'b', word: 'c' }],
  bit: [{ word: 'a', detail: 'b', palette: 'b', figure: 'b', motion: 'a', signal: 'b' }, { figure: 'b', palette: 'a', word: 'b', motion: 'a', detail: 'b', signal: 'a' }, { figure: 'a', motion: 'b', palette: 'b', detail: 'a', signal: 'b', word: 'a' }],
};

/** The study itself, as ink: how near a point is to one of its crests at loop time T. */
const near = (d, w) => smooth(1 - Math.abs(d) / w), ph = (T) => (TAU * T) / LOOP;
const study = {
  Fold: (u, v, T) => near(v - 0.5 - 0.22 * Math.sin(TAU * 0.85 * u - 3 * ph(T)), 0.5),
  Bands: (u, v, T) => Math.max(...[-0.36, 0, 0.36].map((o) => near(v - 0.5 - o - 0.14 * Math.sin(TAU * 0.7 * u - 3 * ph(T)), 0.17))),
  Interference: (u, v, T) => Math.max(...[0, 1, 2, 3].flatMap((k) => [near(v - (k + 0.5) / 4 - 0.11 * Math.sin(TAU * u - 3 * ph(T) + k), 0.085), near(v - (k + 0.5) / 4 + 0.11 * Math.sin(TAU * u + 3 * ph(T) + k), 0.085)])),
  'Phase shift': (u, v, T) => near(v - 0.5 - 0.36 * Math.sin(TAU * 1.5 * u - 6 * ph(T)), 0.2),
};

export default await print('bento', { title: 'Bento Reel', size: [1920, 1080], fps: 30, poster: 1.5, loop: true }, (K) => {
  const { W, H, fit, one } = K, pair = (n) => { const p = K.pair(n === 'i' ? 'a' : n); return n === 'i' ? { ...p, ground: p.ink, ink: p.ground, note: p.ground } : p; }, CX = W / 4, CY = H / 3, P = one ? 44 : 32, foot = one ? 56 : 40, sheetOf = K.pick({ page: sheets.page, paper: sheets.page, hockney: sheets.hockney, bit: sheets.bit });
  const [move, , ease] = K.set.show ?? [], layers = [];
  // Tiles land from the theme's own side, a tenth of a second apart.
  const wait = ([c, r, cs, rs]) => (cs * rs >= 4 ? 0 : K.pick({ page: c <= 1 ? 0.2 : 0.1, paper: r === 0 ? 0.2 : 0.1, hockney: r === 2 ? 0.2 : 0.1, bit: (c + r) % 2 ? 0.2 : 0.1 }));

  /** A tile's value far too large: it comes with its sheet, creeps, and on the beat snaps to the measure. */
  const crops = { 0: { s: 2.3, x: -420, y: 330, dx: -190, tile: 'word' }, 2: { s: 2.4, x: -300, y: 260, dx: -110, tile: 'figure' } };
  const large = (k) => { const { at: [c, r, cs, rs], value } = cuts[k][crops[k].tile], w = cs * CX, h = rs * CY, size = Math.min(fit(value, { w: w - 2 * P }), (h - 190) / K.cap()); return { value, size, x: c * CX + P, y: r * CY + h - (one ? 72 : 56), p: pair(sheetOf[k][crops[k].tile]), left: c * CX, top: r * CY, w, h }; };

  const crop = (k) => { const g = large(k), c = crops[k]; return K.run(g.value, { x: g.x - g.left + c.x, y: g.y - g.top + c.y, size: g.size * c.s, colour: g.p.ink }); };

  /** One cut of the sheet, put down from T on. The first is already there when the loop starts. */
  const lay = (k, T, until, open) => {
    const big = [], small = [];
    for (const [name, tile] of Object.entries(cuts[k])) {
      const [c, r, cs, rs] = tile.at, x = c * CX, y = r * CY, w = cs * CX, h = rs * CY, p = pair(sheetOf[k][name]), id = `${name}-${k}${open ? '-open' : ''}`, at = open ? 0 : +(T + wait(tile.at)).toFixed(2), main = cs * rs >= 4, out = main ? big : small;
      const enter = open ? undefined : one ? { move: 'fade', duration: 0.01, ease: 'linear' } : { move, duration: 0.28, ease: 'cubic.out' };
      const room = { figure: one ? 0.5 : 0.62, word: 0.56, signal: 0.42, motion: one ? 0.2 : 0.26, detail: one ? 0.2 : 0.26, palette: 0.36 }[name] * Math.min(h, CY), size = Math.min(fit(tile.value, { w: w - 2 * P }), room / K.cap());
      out.push(K.rect(id, { x, y, w, h, colour: p.ground, at, enter, more: 'overflow:hidden', html: main && crops[k] ? crop(k) : K.tag(tile.label, { x: P, y: one ? 46 : 28, size: main ? 44 : 36, colour: p.note }) + (main ? '' : K.run(tile.value, { x: P, y: h - foot, size, colour: p.ink })) }));
      if (one) out.push(...K.rules(id + '-frame', { xs: [K.CW / 2, w - K.CW / 2], ys: [K.CH / 2, h - K.CH / 2], x, y, w, h, colour: p.ink, at }));
      // Live ink lies on the whole tile and is empty under the words, so it lands with its sheet.
      const top = one ? 94 : 84, under = h - foot - K.cap() * size - (one ? 36 : 28), full = until - at;
      const ink = (tone, more = {}) => out.push(...K.marks(id + '-ink', { x, y, w, h, colour: p.ink, at, length: full, fine: true, rate: 10, enter, tone, ...more }));
      const at01 = (v) => (v * h - top) / (under - top);
      if (study[tile.value]) ink((u, v, t) => { const q = at01(v); return q < 0 || q > 1 || (one && (u * w < P - 4 || u * w > w - P + 4)) ? 0 : study[tile.value](u, q, at + t); });
      if (name === 'signal') ink((u, v, t) => { const q = at01(v), s = (u * w - P) / (w - 2 * P), d = (((s - ((at + t) * 3) / LOOP) % 1) + 1.5) % 1 - 0.5; return q < 0 || q > 1 || s < 0 || s > 1 ? 0 : 0.14 + 0.86 * near(d, 0.3); });
    }
    return { big, small };
  };

  const cut = [lay(0, 0, HOLD + SWAP, true), lay(1, HOLD, 2 * HOLD + 2 * SWAP), lay(2, 2 * HOLD + SWAP, LOOP), lay(0, 3 * HOLD + 2 * SWAP, LOOP)];
  const sweep = (u, v, t) => 1.22 - 0.72 * smooth(1 - Math.abs(0.75 * u + 0.25 * v - 0.75 * t + 0.14) / 0.26);
  /** The crop let go: its neighbours have landed and cover what runs over the edge of its tile. */
  const free = (k, at, snapAt, len) => { const g = large(k), { tile, ...c } = crops[k]; return [
    K.rect('plain-' + k, { x: g.left, y: g.top, w: g.w, h: g.h, colour: g.p.ground, at }), one ? K.rules('plain-frame-' + k, { xs: [K.CW / 2, g.w - K.CW / 2], ys: [K.CH / 2, g.h - K.CH / 2], x: g.left, y: g.top, w: g.w, h: g.h, colour: g.p.ink, at }) : [],
    K.word('large-' + k, g.value, { x: g.x, y: g.y, size: g.size, colour: g.p.ink, plate: g.p.plate === g.p.ground ? g.p.hot : g.p.plate, ground: g.p.ground, at, snapAt, crop: c, len, show: 'cut', tone: sweep }),
    K.note('large-label-' + k, cuts[k][tile].label, { x: g.left + P, y: g.top + (one ? 46 : 28), size: 44, colour: g.p.note, at: snapAt + 0.15 }),
  ]; };

  // 1 · the word
  layers.push(cut[0].big, free(0, 0, 0.8, HOLD + SWAP), cut[0].small);
  // 2 · the frames of one loop, put together digit by digit
  {
    const [c, r, cs, rs] = cuts[1].figure.at, x = c * CX, y = r * CY, w = cs * CX, h = rs * CY, p = pair(sheetOf[1].figure), size = Math.min(K.figures('243', { w: w - 2 * P }), (h - 190) / K.cap()), at = HOLD + 0.2, top = y + h - 56 - K.cap() * size;
    layers.push(cut[1].big, cut[1].small, K.count('large-1', 243, { x: x + P, y: y + h - (one ? 72 : 56), size, colour: p.ink, at, duration: 0.3, stagger: 0.07, empty: true }),
      K.marks('large-1-ink', { x: x + (one ? 40 : 16), y: Math.floor(top - 24), w: w - (one ? 80 : 16), h: Math.ceil(K.cap() * size + 48), colour: p.ground, holes: true, fine: true, at: at + 0.7, length: 2 * HOLD + SWAP - at - 0.7 + 0.3, tone: (u, v, t) => Math.max(0.55, sweep(u, v, t)), enter: undefined }));
  }
  // 3 · the seconds
  layers.push(cut[2].big, free(2, 2 * (HOLD + SWAP), 2 * (HOLD + SWAP) + 0.6, LOOP), cut[2].small);
  // and the first cut again, its word still a crop: the loop closes on it
  layers.push(cut[3].big, cut[3].small);

  return [K.scene('bento', LOOP, sheetOf[0].word, 'One sheet, cut three ways: each cut gives the big tile to another fact.', layers)];
});
