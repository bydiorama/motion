// The press: what the six films in Print share.
//
// A film here is a composition of flat sheets, type set to a measure and one ink at a time.
// It is written once. `THEME` picks the look, and the look decides the pairs of ground and
// ink, the side a sheet comes from, how it travels, how a word is uncovered, what the marks
// inside a letter or a bar are, and what a turn between two sheets looks like.
//
//   THEME=paper node bin/motion.mjs make studies/direction-2/print-all/craft.film.mjs --out …/craft-paper.film.json
//
// In Bit every tone is typed: the marks are characters of the look's own mono face, bars are
// made of their own numbers, rules are rows of `-` and `|`, and a turn retypes the screen.
//
// Edit here: `looks` for how a theme prints, `quiet` for the lighter treatment a film can ask for.
// Colour, faces and marks are in ../themes.mjs.
import { linkSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { film, layer } from '@bydiorama/motion/build';
import { displayType, face, faceCss, filmTheme, monoType, themes } from '../themes.mjs';
import { press } from '../lib/raster.mjs';
import { indexedPng } from '../lib/png.mjs';
import { counter, css, path, px, snapTo } from '../lib/film.mjs';
import { clamp, hash, rgb, smooth, threshold64 } from '../lib/cells.mjs';
import { launch } from '../../../src/cli/browser.ts';
// The homepage's own light: one fold of it, as the opening draws it.
import { lightFold } from '../../../apps/site/src/lib/matrix.ts';

export { clamp, hash, layer, path, px, smooth };
const cut = { move: 'fade', duration: 0.01, ease: 'linear' };
const s3 = (n) => +n.toFixed(3);

/**
 * How a look prints. A pair also gives `note`, the ink of small type: blue on stucco is 4.3 to 1,
 * enough for a headline and not for a label, so there Hockney's labels are black. `pairs`: four sheets as [ground, ink, emphasis, late plate]. `from`: the
 * side sheets come from. `slide`, `snap`: the two moves. `show`: how type is uncovered.
 * `offset`: how far out of register the late plate lands.
 */
const looks = {
  page: (l) => ({
    pairs: { a: [l.raised, l.ink, l.accent, l.support], b: [l.support, l.onSupport, l.accent, l.raised], c: [l.accent, l.onAccent, l.support, l.support], d: [l.ground, l.ink, l.accent, l.support] },
    from: [1, 0], slide: ['quint.inOut', 0.6], snap: ['expressive.out', 0.5], show: ['wipe-right', 0.42, 'cubic.inOut'], rise: ['mask-up', 0.5, 'expressive.out'], offset: [26, 0], rule: 2,
  }),
  paper: (l) => ({
    pairs: { a: [l.raised, l.ink, l.accent, l.accent], b: [l.support, l.onSupport, l.raised, l.ink], c: [l.accent, l.onAccent, l.ink, l.ink], d: [l.ground, l.ink, l.support, l.support] },
    from: [0, 1], slide: ['cubic.inOut', 0.6], snap: ['snap.out', 0.5], show: ['wipe-up', 0.42, 'cubic.inOut'], rise: ['mask-up', 0.45, 'snap.out'], offset: [-16, 14], rule: 3,
  }),
  hockney: (l) => ({
    pairs: { a: [l.ground, l.ink, l.accent, l.support], b: [l.accent, l.onAccent, l.ground, l.support], c: [l.page, l.ground, l.ground, l.accent], d: [l.stucco, l.ground, l.ground, l.support] },
    from: [0, -1], slide: [{ spring: { duration: 0.55, bounce: 0.22 } }, 0.55], snap: [{ spring: { duration: 0.5, bounce: 0.34 } }, 0.5], show: ['wipe-down', 0.42, 'cubic.inOut'], rise: ['mask-down', 0.5, 'snap.out'], offset: [18, 18], rule: 3,
  }),
  bit: (l) => ({
    pairs: { a: [l.ground, l.ink, l.ink, l.ink], b: [l.ink, l.ground, l.ground, l.ground], c: [l.ink, l.ground, l.ground, l.ground], d: [l.ground, l.ink, l.ink, l.ink] },
    from: [1, 0], slide: [{ steps: 4 }, 0.2667], snap: [{ steps: 3 }, 0.15], show: null, rise: null, offset: [60, 0], rule: 6,
  }),
};
/** `n` colours through the stops given, evenly. */
const through = (stops, n = 256) => Array.from({ length: n }, (_, i) => { const at = (i / (n - 1)) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(at)), [a, b] = [rgb(stops[k]), rgb(stops[k + 1])]; return a.map((v, c) => Math.round(v + (b[c] - v) * (at - k))); });

/**
 * The lighter treatment, for a film that asks for it with `quiet: true`. It comes with `K.label`,
 * `K.light` and `K.spine`, and a film that uses it prints nothing else: no screens, no gradient.
 * - `display`: the light cut of the theme's display face. Paper and Bit bring a file of their own.
 * - `label`: small type, in the mono face and in capitals.
 * - `room`: the margin of a sheet, the margin beside a spine, and the spine's width.
 * - `cell`: the one effect is the homepage's: a folded ribbon of light on a fixed square lattice.
 *   This is the side of a square, in px.
 * - `sheets`: four sheets. `ground` and `ink`; `light` is the ribbon's colours, from where there is
 *   none (the sheet itself) to its crest; `solid` are the colours of a lit bar, whose first is the
 *   bar at rest; `flat` is an unlit one; `spine` and `spineInk`. On a light sheet the ribbon is ink.
 */
const room = { pad: 52, beside: 44, spine: 100 }, label = { size: 32, leading: 1.25 }, cell = 10;
const quiet = {
  page: (l) => ({
    display: { weight: 250, tracking: -0.055 }, label, room, cell,
    sheets: {
      a: { ground: l.ground, ink: l.ink, light: l.ramp, spine: l.support, spineInk: l.ink },
      b: { ground: l.accent, ink: l.onAccent, light: [l.accent, l.ramp[6], l.ramp[5], l.support, l.ramp[3], l.ramp[2]], spine: l.ground, spineInk: l.ink },
      c: { ground: l.support, ink: l.ink, flat: l.ground, solid: l.ramp, spine: l.accent, spineInk: l.onAccent },
      d: { ground: l.ground, ink: l.ink, solid: l.ramp.slice(3), spine: l.support, spineInk: l.ink },
    },
  }),
  paper: (l) => ({
    display: { files: { 300: 'Spectral-Light.woff2' }, weight: 300 }, label, room, cell,
    sheets: {
      a: { ground: l.raised, ink: l.ink, light: [l.raised, ...l.ramp.slice(1, 7)], spine: l.support, spineInk: l.onSupport },
      b: { ground: l.accent, ink: l.onAccent, light: [l.accent, '#E0705F', '#F1BDB2', l.raised, '#FFFFFF'], spine: l.ink, spineInk: l.raised },
      c: { ground: l.support, ink: l.onSupport, flat: l.raised, solid: [l.raised, ...l.ramp.slice(1, 7)], spine: l.raised, spineInk: l.ink },
      d: { ground: l.raised, ink: l.ink, solid: [l.accent, '#9E2012', '#5A1A12', l.ink], spine: l.accent, spineInk: l.onAccent },
    },
  }),
  hockney: (l) => ({
    display: { weight: 300, tracking: -0.055 }, label, room, cell,
    sheets: {
      a: { ground: l.ground, ink: l.ink, light: l.ramp, spine: l.accent, spineInk: l.onAccent },
      b: { ground: l.accent, ink: l.onAccent, light: [l.accent, l.ramp[4], l.support, l.ramp[1], l.ground, l.raised], spine: l.ground, spineInk: l.ink },
      c: { ground: l.page, ink: l.onAccent, flat: l.ground, solid: l.ramp, spine: l.accent, spineInk: l.onAccent },
      d: { ground: l.stucco, ink: l.onAccent, solid: l.ramp, spine: l.ground, spineInk: l.ink },
    },
  }),
  bit: (l) => ({
    display: { family: 'Martian Mono Light', files: { 200: 'MartianMono-Light.woff2' }, weight: 200, tracking: -0.09 }, label: { ...label, size: 36 }, room, cell,
    sheets: {
      a: { ground: l.ground, ink: l.ink, light: [l.ground, l.ink], spine: l.ink, spineInk: l.ground },
      b: { ground: l.ink, ink: l.ground, light: [l.ink, l.ground], spine: l.ground, spineInk: l.ink },
      c: { ground: l.ground, ink: l.ink, flat: l.ink, solid: [l.ground, l.ink], spine: l.ink, spineInk: l.ground },
      d: { ground: l.ink, ink: l.ground, solid: [l.ink, l.ground], spine: l.ground, spineInk: l.ink },
    },
  }),
};

/**
 * Paper's screen: round dots on a 45 degree lattice, 11 px apart, that meet at half tone and
 * leave round holes above it. Each pixel's threshold is its rank, so a tone is its coverage.
 */
const DOT = 16, dots = (() => {
  const at = Array.from({ length: DOT * DOT }, (_, i) => { const x = (i % DOT) + 0.5, y = Math.floor(i / DOT) + 0.5, k = (2 * Math.PI) / DOT; return [i, Math.cos(k * (x + y)) + Math.cos(k * (x - y)) + 1e-4 * hash(i)]; }).sort((a, b) => b[1] - a[1]);
  const out = new Float32Array(DOT * DOT);
  at.forEach(([i], n) => { out[i] = (n + 0.5) / at.length; });
  return out;
})();
const RAMP = ' .:-=+*#%@';
/** Bit's tones, light to full: characters, then cells with a character cut out of them, then solid. */
const TONES = [' 0', '.0', ':0', '-0', '=0', '+0', '*0', '#0', '%0', '@0', '#1', '*1', '+1', '-1', ':1', '.1', ' 2'];

/**
 * Composes a film for the theme in `THEME`. `compose(K)` returns the scenes. It runs twice:
 * once to collect the words it sets, and again with their ink measured in the real face.
 */
export async function print(name, { title, size: [W, H], fps, poster, loop, quiet: lighter = false }, compose) {
  const theme = process.env.THEME ?? 'page', plain = themes[theme], calm = lighter ? quiet[theme](plain) : null, own = calm?.display;
  // A face that brings its own files replaces the theme's; small type keeps the theme's file.
  const look = own ? { ...plain, display: { ...plain.display, ...(own.files ? { file: undefined } : {}), ...own }, mono: { ...plain.mono, file: plain.mono.file ?? plain.display.file } } : plain, set = looks[theme](look), one = theme === 'bit';
  const M = 32, wanted = new Map(), jobs = [], dir = new URL(`./ink/${name}-${theme}/`, import.meta.url);
  const [CW, CH] = W > H ? [20, 36] : [18, 30], small = [15, 27];
  let measured = null;

  // ---- type
  /** The ink of a run at 1 em: x0, x1 from the pen, y0, y1 from the line's top, and its advance. */
  const box = (text, kind = 'display') => {
    const key = kind + '|' + text;
    wanted.set(key, { text, kind });
    return measured?.get(key) ?? { x0: 0, x1: text.length * 0.5, y0: 0.1, y1: 0.8, adv: text.length * 0.5 };
  };
  const base = () => box('H').y1, cap = () => box('H').y1 - box('H').y0;
  const PADX = 0.14, PADY = 0.3;
  /** The size at which a run fills a width, a cap height, or the smaller of the two. */
  const fit = (text, { w = Infinity, h = Infinity }) => { const b = box(text); return Math.floor(Math.min(w / (b.x1 - b.x0), h / cap())); };
  /** Where a run stands when its ink starts (or ends) at x and its baseline is at y. */
  const stand = (text, size, x, y, align) => {
    const b = box(text), left = align === 'right' ? x - b.x1 * size : align === 'center' ? x - ((b.x0 + b.x1) / 2) * size : x - b.x0 * size;
    return { pen: left, top: y - base() * size, left: left + b.x0 * size, right: left + b.x1 * size, inkTop: y - (base() - b.y0) * size, inkFoot: y + (b.y1 - base()) * size };
  };
  const typeCss = (size, colour, more = {}) => ({ ...css(displayType(look, size)), color: colour, padding: `${PADY}em ${PADX}em`, '--m-mask-pad': '0em', ...more });
  const typePlace = (g, size) => px(g.pen - PADX * size, g.top - PADY * size);
  /** One run typed: the whole word each time, with the letters that are not due yet hidden. They start on frames, so that a pull moves them all at once. */
  const typed = (id, text, at, rate, make) => {
    const n = [...text].length, step = Math.max(1, Math.ceil(n / 16)), out = [];
    for (let i = 0; i < n; i += step) out.push(make(`${id}-${i}`, [...text].map((c, j) => (j >= i && j < i + step ? c : `<span style="visibility:hidden">${c}</span>`)).join(''), +(Math.round((at + i * rate) * fps) / fps).toFixed(4)));
    return out;
  };

  /** A line of display type. `show`: 'show' uncovers it, 'rise' lifts it, 'cut' puts it there. */
  const type = (id, text, { x = M, y, w = W - 2 * M, h, size = fit(text, { w, h }), align = 'left', colour, at = 0, show = 'show', rate = 0.03, tracks, more = {} }) => {
    const g = stand(text, size, x, y, align), place = typePlace(g, size), style = { align: 'left', css: typeCss(size, colour, more) };
    if (show === 'typed' || (one && show !== 'cut')) return typed(id, text, at, rate, (n, html, t) => layer(n, 'el/html', { props: { html }, place, style, at: t, enter: cut, ...(tracks ? { tracks } : {}) }));
    const e = show === 'cut' ? (at ? cut : null) : { move: set[show][0], duration: set[show][1], ease: set[show][2] };
    return [layer(id, 'el/text', { props: { text }, place, style, at, ...(e ? { enter: e } : {}), ...(tracks ? { tracks } : {}) })];
  };

  /**
   * The big word: printed far too large, creeping under the edge of its sheet; on the beat it
   * snaps to the measure, and its second plate falls into register after it. `tone` opens the
   * letters with live ink: (u, v, t) over the word's own box, 1 is solid. `trap`: a line of the
   * sheet's colour round the letters, so that in one bit they stay apart from what is behind.
   */
  const word = (id, text, { x = M, y, w = W - 2 * M, h, size = fit(text, { w, h }), align = 'left', colour, plate, ground, at = 0, crop, snapAt, len, tone, show = 'show', fine = true, floor = 0.55, trap = one && crop ? Math.round(Math.min(26, size * 0.06)) : 0 }) => {
    const g = stand(text, size, x, y, align), place = typePlace(g, size), [ease, dur] = set.snap, [ox, oy] = set.offset.map((v) => Math.round(v * Math.min(1, size / 560)));
    const c = { s: 2.6, x: 0, y: 0, dx: -60, dy: 0, ...crop }, to = { x: 0, y: 0, scale: 1 };
    const origin = `${((PADX + box(text).x0) * size).toFixed(1)}px ${((PADY + base()) * size).toFixed(1)}px`;
    const go = (from, end, t) => snapTo(from, end, t, dur, ease, one ? 1 : 0.04), out = [];
    const tracks = crop && {
      x: path(c.x, [c.x + c.dx, 0, snapAt - at, creepEase(snapAt - at)], ...go(c.x + c.dx, to.x, snapAt - at)),
      y: path(c.y, [c.y + c.dy, 0, snapAt - at, creepEase(snapAt - at)], ...go(c.y + c.dy, to.y, snapAt - at)),
      scale: path(c.s, ...go(c.s, 1, snapAt - at)),
    };
    const style = (col) => ({ align: 'left', css: typeCss(size, col, { 'transform-origin': origin, ...(trap ? { '-webkit-text-stroke': `${trap}px ${ground}`, 'paint-order': 'stroke fill' } : {}) }) });
    if (plate && crop) {
      const t0 = s3(snapAt + (one ? 0.05 : 0.12)), late = one ? 0.1 : 0.2;
      out.push(layer(id + '-plate', 'el/text', { props: { text }, place, style: style(plate), at: t0, tracks: { x: path(ox, [0, late, one ? 0.1 : 0.3, one ? { steps: 1 } : 'snap.out']), y: path(oy, [0, late, one ? 0.1 : 0.3, one ? { steps: 1 } : 'snap.out']), opacity: [[0, 1, 'linear'], [late + 0.3, 1, 'linear'], [late + 0.31, 0, 'linear']] } }));
    }
    const enter = show === 'cut' ? (at ? cut : null) : one ? cut : { move: set[show][0], duration: set[show][1], ease: set[show][2] };
    out.push(layer(id, 'el/text', { props: { text }, place, style: style(colour), at, ...(enter ? { enter } : {}), ...(tracks ? { tracks } : {}) }));
    if (tone) {
      // The holes are the sheet's own colour over the word, so the letters open without a second ink.
      const start = crop ? s3(snapAt + (one ? 0.5 : 0.65)) : at, m = 4, bx = { x: Math.floor(g.left - m), y: Math.floor(g.inkTop - m), w: Math.ceil(g.right - g.left + 2 * m), h: Math.ceil(g.inkFoot - g.inkTop + 2 * m) };
      out.push(...marks(id + '-ink', { ...bx, colour: ground, length: len - start, at: start, holes: true, fine, tone: (u, v, t) => Math.max(floor, tone(u, v, t)) }));
    }
    return out;
  };
  /**
   * A sheet that carries type across the frame: three poses on the beat, then a short settle (two
   * hard poses in Bit). With one long ease every letter crosses every point on its way, and the
   * frame flashes. Spread it into `path`.
   */
  const slip = (from, to, at) => {
    const left = to + (from - to) * K.pick({ page: 0.05, paper: 0.05, hockney: 0.02 }), run = 0.1;
    return one ? [[to, at, 0.1333, { steps: 2 }]] : [[left, at, run, { steps: 3 }], [to, at + run, 0.4, theme === 'hockney' ? { spring: { duration: 0.4, bounce: 0.2 } } : set.snap[0]]];
  };
  const creepEase = (dur) => (one ? { steps: Math.max(2, Math.round(dur * 6)) } : 'linear');

  /** A small note in the mono face. `y` is its top. */
  const note = (id, text, { x = M, y, size = 40, colour, align = 'left', at = 0, weight, leading = 1.12 }) => [layer(id, 'el/text', {
    props: { text }, at, ...(at ? { enter: one ? cut : { move: 'wipe-right', duration: 0.35, ease: 'snap.out' } } : {}),
    place: px(x, y, align === 'right' ? 'top-right' : align === 'center' ? 'top' : 'top-left'), style: { align, css: { ...css(monoType(look, size, { leading, ...(weight ? { weight } : {}) })), color: colour } },
  })];

  /** The same two, as parts of a sheet's own html: they ride and are uncovered with it. */
  const run = (text, { x, y, size, colour, align }) => { const g = stand(text, size, x, y, align); return `<span style="position:absolute;left:${(g.pen - PADX * size).toFixed(1)}px;top:${(g.top - PADY * size).toFixed(1)}px;white-space:pre;${displayType(look, size)};padding:${PADY}em ${PADX}em;color:${colour}">${text}</span>`; };
  const tag = (text, { x, y, size = 40, colour }) => `<span style="position:absolute;left:${x}px;top:${y}px;white-space:pre;${monoType(look, size, { leading: 1.12 })};color:${colour}">${text}</span>`;

  // ---- flat parts
  const rect = (id, { x, y, w, h, colour, at = 0, enter, tracks, html = '', more = '', origin }) => layer(id, 'el/html', { props: { html: `<div style="position:relative;box-sizing:border-box;width:${Math.ceil(w)}px;height:${Math.ceil(h)}px;background:${colour};${more}">${html}</div>` }, style: { align: 'left', ...(origin ? { css: { 'transform-origin': origin } } : {}) }, place: px(x, y), at, ...(enter ? { enter } : {}), ...(tracks ? { tracks } : {}) });
  /** A sheet that slides to its place from the theme's side, or from the side named. */
  const sheet = (id, { x = 0, y = 0, w = W, h = H, colour, at = 0, from = set.from, dist = [W, H] }) => [rect(id, { x, y, w, h, colour, at, tracks: { ...(from[0] ? { x: path(from[0] * dist[0], [0, 0, set.slide[1], set.slide[0]]) } : {}), ...(from[1] ? { y: path(from[1] * dist[1], [0, 0, set.slide[1], set.slide[0]]) } : {}) } })];
  /** Rules: thin lines, or in Bit rows and columns of characters. All one picture. */
  const rules = (id, { xs = [], ys = [], x = 0, y = 0, w = W, h = H, colour, soft = 0.28, at = 0, thick = set.rule, tracks }) => {
    const e = tracks ? { at, tracks } : at ? { at, enter: one ? cut : { move: set.show[0], duration: 0.5, ease: set.show[2] } } : {};
    if (one) { const job = { kind: 'lines', name: id, xs, ys, w, h, colour }; jobs.push(job); return [layer(id, 'el/html', { props: { html: `<div style="width:${w}px;height:${h}px;background:url(${job.url ?? ''}) 0 0/100% 100%"></div>` }, place: px(x, y), ...e, job })]; }
    const line = `color-mix(in srgb,${colour} ${Math.round(soft * 100)}%,transparent)`;
    return [layer(id, 'el/html', { props: { html: `<div style="position:relative;width:${w}px;height:${h}px">${[...xs.map((v) => `left:${v - thick / 2}px;top:0;width:${thick}px;height:100%`), ...ys.map((v) => `top:${v - thick / 2}px;left:0;height:${thick}px;width:100%`)].map((d) => `<i style="position:absolute;${d};background:${line}"></i>`).join('')}</div>` }, place: px(x, y), ...e })];
  };

  // ---- ink
  /**
   * Live ink: pictures of marks, dense where `tone(u, v, t)` is high. As `holes` it draws the
   * sheet's colour where ink is missing, to lie over type. In Bit the marks are characters from
   * a ramp, or the ones of `text`, which rolls.
   */
  const marks = (id, { x, y, w, h, colour, length, at = 0, holes = false, fine = false, tone, text, roll = 5, rate = one ? 10 : 12, enter, flip = false, tracks }) => {
    const n = Math.max(1, Math.floor(length * rate)), file = `${String(jobs.length).padStart(2, '0')}-${id}`;
    // Ink fills whole marks; holes may run over the edge of a word, never short of it.
    const { mark } = look.texture, tex = mark === 'dot' ? { pitch: 4 } : mark === 'tile' && fine ? { pitch: 10, grain: 2 } : look.texture, S = mark === 'cell' ? 1 : mark === 'dot' ? 4 : tex.pitch / (tex.grain ?? 3);
    const whole = (v) => Math.max(1, Math[holes ? 'ceil' : 'round'](v / tex.pitch)) * S, cols = whole(w), rows = whole(h), wide = one ? Math.ceil(w) : (cols * tex.pitch) / S;
    jobs.push({ kind: 'marks', file, w: Math.ceil(w), h: Math.ceil(h), colour, n, rate, holes, fine, tone, text, roll, flip, pitch: tex.pitch, S, cols, rows });
    return [layer(id, 'el/frames', { props: { src: `ink/${name}-${theme}/${file}/%03d.png` }, params: { first: 0, last: n - 1, fps: rate, width: wide }, place: px(x, y), at, style: { css: { 'image-rendering': one ? 'auto' : 'pixelated' } }, ...(enter ? { enter } : {}), ...(tracks ? { tracks } : {}) })];
  };
  /**
   * Free marks: what `draw(g, t)` puts down, in flat colours, for marks that travel and so fit no
   * lattice. `g.mark` is the theme's own mark (a square, in Paper a dot), `g.ring` its outline.
   */
  const plot = (id, { x = 0, y = 0, w = W, h = H, colours, length, at = 0, rate = 30, draw, enter, tracks }) => {
    const n = Math.max(1, Math.floor(length * rate)), file = `${String(jobs.length).padStart(2, '0')}-${id}`;
    jobs.push({ kind: 'plot', file, w, h, colours, n, rate, draw });
    return [layer(id, 'el/frames', { props: { src: `ink/${name}-${theme}/${file}/%03d.png` }, params: { first: 0, last: n - 1, fps: rate, width: w }, place: px(x, y), at, ...(enter ? { enter } : {}), ...(tracks ? { tracks } : {}) })];
  };
  /**
   * Cells of light: one colour a square, where `level(u, v, t)` runs through `colours`, 0 to 1, and
   * below 0 leaves the square out. A thin lattice of `ground` lies over it. In Bit a level is a character.
   */
  const cells = (id, { x, y, w, h, colours, ground, pitch = 10, length, at = 0, rate = one ? 10 : 30, level, enter, tracks }) => {
    const n = Math.max(1, Math.ceil(length * rate)), file = `${String(jobs.length).padStart(2, '0')}-${id}`, cols = Math.ceil(w / pitch), rows = Math.ceil(h / pitch), wide = one ? Math.ceil(w) : cols * pitch, ride = { at, ...(enter ? { enter } : {}), ...(tracks ? { tracks } : {}) };
    if (one) jobs.push({ kind: 'marks', file, w: Math.ceil(w), h: Math.ceil(h), colour: colours.at(-1), n, rate, tone: level });
    else jobs.push({ kind: 'cells', file, w, h, colours, n, rate, pitch, cols, rows, level });
    const line = `color-mix(in srgb,${ground} 47%,transparent)`, edge = `transparent ${pitch - 1}px,${line} 0`;
    return [layer(id, 'el/frames', { props: { src: `ink/${name}-${theme}/${file}/%03d.png` }, params: { first: 0, last: n - 1, fps: rate, width: wide }, place: px(x, y), style: { css: { 'image-rendering': one ? 'auto' : 'pixelated' } }, ...ride }),
      ...(one ? [] : [rect(id + '-lattice', { x, y, w, h, colour: `linear-gradient(to right,${edge}) 0 0/${pitch}px ${pitch}px,linear-gradient(${edge}) 0 0/${pitch}px ${pitch}px`, ...ride })])];
  };
  /**
   * A sentence that is there from the first frame and is inked word by word, each word at once.
   * `hot` words take the emphasis. Marks under it keep clear of the letters by `trap` px. Over a
   * gradient `behind(x, y)` gives the ground as css, so that the clearance shows no edge.
   */
  const fill = (id, lines, { x = M, ys, size, align = 'left', colour, dim, emphasis, hot = [], ground, behind, trap = 0, at = 0, dur }) => {
    const words = lines.flatMap((l, i) => l.split(' ').map((w, j) => [i, j, w])), out = [];
    const put = (n, l, i, html, more, t = 0) => { const g = stand(l, size, x, ys[i], align); return layer(n, 'el/html', { props: { html }, place: typePlace(g, size), style: { align: 'left', css: typeCss(size, more.color, more) }, at: t, ...(t ? { enter: cut } : {}) }); };
    const clearance = (l, i) => { if (!behind) return { color: ground, '-webkit-text-stroke': `${trap * 2}px ${ground}` }; const g = stand(l, size, x, ys[i], align); return { color: 'transparent', background: behind(g.pen - PADX * size, g.top - PADY * size), '-webkit-background-clip': 'text', 'background-clip': 'text', '-webkit-text-stroke': `${trap * 2}px transparent` }; };
    if (trap) out.push(...lines.map((l, i) => put(`${id}-trap-${i}`, l, i, l, clearance(l, i))));
    out.push(...lines.map((l, i) => put(`${id}-dim-${i}`, l, i, l, one ? { color: ground, '-webkit-text-stroke': `6px ${colour}`, 'paint-order': 'stroke fill' } : { color: dim })));
    out.push(...words.map(([i, j, w], n) => put(`${id}-${n}`, lines[i], i, lines[i].split(' ').map((v, k) => (k === j ? v : `<span style="visibility:hidden">${v}</span>`)).join(' '), { color: hot.includes(w.replace(/[.,]/g, '')) ? emphasis : colour, ...(one && dim !== ground ? { '-webkit-text-stroke': `16px ${ground}`, 'paint-order': 'stroke fill' } : {}) }, Math.max(1 / fps, Math.round((at + (dur * n) / words.length) * fps) / fps))));
    return out;
  };
  /** A bar. Flat ink, or a screen when `tone` is given; in Bit it is made of its own number. */
  const bar = (id, { x, y, w, h, colour, text = '0', length, at = 0, grow = 'right', dur = 0.6, tone, fine, ease = typeof set.slide[0] === 'string' ? set.slide[0] : 'expressive.out', roll, flip }) => {
    if (one) return marks(id, { x, y, w, h, colour, length: length - at, at, text, roll, flip, tone: (u, v, t) => ((grow === 'up' ? 1 - v : grow === 'down' ? v : u) < smooth(t / dur) ? (tone ? tone(u, v, t) : 1) : 0) });
    const enter = { move: `wipe-${grow}`, duration: dur, ease };
    if (tone) return marks(id, { x, y, w, h, colour, length: length - at, at, tone, fine, enter });
    return [rect(id, { x, y, w, h, colour, at, enter })];
  };
  /** The ink of a count at 1 em: its digits stand in cells as wide as a zero, the first against the second. */
  const figureInk = (text) => {
    const cell = (c) => (/\d/.test(c) ? Math.max(box('0').adv, box(c).adv) + 0.02 : box(c).adv), all = [...text], last = all.at(-1), first = all[0];
    const l = cell(first) - 0.01 - box(first).adv + box(first).x0, before = all.slice(0, -1).reduce((n, c) => n + cell(c), 0);
    return { l, r: before + (/\d/.test(last) ? (cell(last) - box(last).adv) / 2 : 0) + box(last).x1 };
  };
  /** The size at which a count fills a width. */
  const figures = (text, { w }) => { const { l, r } = figureInk(text); return Math.floor(w / (r - l)); };
  const figureWidth = (text) => { const { l, r } = figureInk(text); return r - l; };
  /** Digits that assemble into a number; its ink starts at x and it stands on y. */
  const count = (id, value, { x = M, y, size, colour, at = 0.03, stagger = one ? 0.08 : 0.07, duration = 0.42, group = true, empty = false }) => {
    const text = group ? value.toLocaleString('en-US') : String(value), { l } = figureInk(text);
    return counter(id, value, { at, duration, stagger, hard: one, group, empty, pad: '0.1em', ease: typeof set.slide[0] === 'string' ? set.slide[0] : 'cubic.inOut', place: px(x - l * size, y - (base() + 0.05) * size), color: colour, style: css(displayType(look, size)) });
  };

  /**
   * A turn: the next sheet covers the old one just before a cut, so the cut itself is flat on
   * flat. Page slides it in from the side, Paper prints a plate first and the sheet over it,
   * Hockney lets it down in columns, Bit retypes the screen from the top.
   */
  const turn = (end, pair, len = 0.5, w = W) => {
    const [ground, ink, , plate] = set.pairs[pair], at = s3(end - len);
    if (one) {
      const rate = 30, n = Math.floor(len * rate), rows = Math.ceil(H / CH);
      const file = `${String(jobs.length).padStart(2, '0')}-turn`;
      jobs.push({ kind: 'turn', file, w, h: H, colour: ink, ground, n, rows });
      return [layer(file.slice(3) + '-' + jobs.length, 'el/frames', { props: { src: `ink/${name}-${theme}/${file}/%03d.png` }, params: { first: 0, last: n - 1, fps: rate, width: w }, place: px(0, 0), at })];
    }
    const part = (id, colour, t, dur, ease, b = {}) => rect(`turn-${id}`, { x: 0, y: 0, w, h: H, colour, at: t, ...b, tracks: { [set.from[0] ? 'x' : 'y']: path(set.from[0] ? set.from[0] * W : set.from[1] * H, [0, 0, dur, ease]) } });
    if (theme === 'page') return [part('sheet', ground, at, len, 'quint.inOut')];
    if (theme === 'paper') return [part('plate', plate, at, len - 0.1, 'cubic.inOut'), part('sheet', ground, s3(at + 0.1), len - 0.1, 'cubic.inOut')];
    return Array.from({ length: 4 }, (_, i) => part('tile-' + i, ground, s3(at + i * 0.05), len - 0.17, 'cubic.out', { x: (i * w) / 4, w: w / 4 + 1 }));
  };

  // ---- the lighter treatment: only in a film with `quiet: true`
  /** A label: small capitals in the mono face. */
  const label = (id, text, o) => note(id, text.toUpperCase(), { size: calm.label.size, leading: calm.label.leading, ...o });
  /**
   * The homepage's ribbon: a loop of light that turns and folds over itself. `cx`, `cy` is its centre
   * and `rx`, `ry` its reach, in px of the stage; `twist` and `lean` bend it, `phase` is where in its
   * turn it starts. Returns how bright it is at a point, 0 to 1. The numbers are the opening's.
   */
  const ribbon = ({ cx, cy, rx, ry = rx, twist = 0.39, lean = -0.31, phase = 0, speed = 1, bright = 1.04 }) => (x, y, t, col = Math.floor(x / calm.cell), row = Math.floor(y / calm.cell)) => {
    const p = phase + t * speed, dy = (y - cy) / ry, dx = (x - cx) / rx, u = dx + twist * Math.sin(3.1 * dy + p), v = dy + dx * (lean + 0.16 * Math.sin(p * 0.7)) + 0.18 * Math.sin(4.6 * dx - p * 1.7 + dy), r = Math.hypot(u, v);
    if (r >= 1.94) return 0;
    const wave = Math.sin(4 * u + 2 * v - p * 1.6), fold = Math.cos(4 * v - 2 * u + p * 0.94);
    return clamp(bright * lightFold(u, v, r - 1 + 0.094 * wave + 0.07 * fold, p, row, col, wave, fold));
  };
  /**
   * The ribbon on sheet `c`, in the box given. It dies away towards every box in `clear` (type and
   * labels, as [x0, y0, x1, y1]) over `soft` px, so it needs no edge of its own.
   */
  const light = (id, c, { x, y, w, h }, { at = 0, length, clear = [], soft = 150, ...how }) => {
    const lit = ribbon(how), away = (X, Y) => clear.reduce((k, [x0, y0, x1, y1]) => Math.min(k, smooth(Math.hypot(Math.max(x0 - X, 0, X - x1), Math.max(y0 - Y, 0, Y - y1)) / soft)), 1);
    return cells(id, { x, y, w, h, colours: c.light, ground: c.ground, pitch: calm.cell, at, length, level: (u, v, t) => { const X = x + u * w, Y = y + v * h, k = away(X, Y); return k ? k * lit(X, Y, t) : 0; } });
  };
  /** The spine of a sheet: a small mark of five bars, then labels turned to read upwards. `labels`: [text, top, height, 'center' or 'flex-start']. */
  const spine = (id, c, labels, at = {}) => {
    const X = calm.room.spine, mark = [38, 38, 30, 20, 10].map((m, i) => `<i style="position:absolute;left:${(X - 38) / 2}px;top:${44 + i * 9}px;width:${m}px;height:${one ? 6 : 5}px;background:${c.spineInk}"></i>`).join('');
    return [{ ...rect('spine-' + id, { x: 0, y: 0, w: X, h: H, colour: c.spine, html: mark }), ...at }, ...labels.map(([text, y, h, to], i) => layer(`spine-${id}-${i}`, 'el/html', { props: { html: `<div style="width:${X}px;height:${h}px;display:flex;align-items:center;justify-content:${to};writing-mode:vertical-rl;transform:rotate(180deg);font-family:var(--m-font-mono);font-size:${(calm.label.size * look.mono.scale).toFixed(1)}px;font-weight:${look.mono.weight};letter-spacing:0;line-height:1;white-space:pre;color:${c.spineInk}">${text.toUpperCase()}</div>` }, style: { align: 'left' }, place: px(0, y), ...at }))];
  };

  /**
   * One quiet gradient as the ground of a film, for a look that prints without a screen. It is half
   * as tall again as the frame and drifts upwards through the whole film: `a` is how far, 0 to 1. It is fixed to the screen, so a shot's camera moves over it and a cut does not touch it.
   * `back` is the layer, `css(x, y, a)` the same picture for a part whose corner stands at (x, y).
   */
  const sky = (colours) => {
    const blend = `linear-gradient(180deg,${colours.join(',')})`, tall = 1.5 * H, y = (a) => -0.5 * H * a;
    return { back: (length, a, b) => ({ id: 'sky', use: 'el/html', screen: true, props: { html: `<div style="position:absolute;left:0;top:0;width:${W}px;height:${tall}px;background:${blend}"></div>` }, at: 0, tracks: { y: path(y(a), [s3(y(b)), 0, length, 'linear']) } }), css: (left, top, a) => `${blend} ${(-left).toFixed(1)}px ${(y(a) - top).toFixed(1)}px/${W}px ${tall}px no-repeat` };
  };

  /** A scene on one sheet. Only the first brings the faces: they serve the whole film. What is fixed to the screen goes first, under the camera. */
  let first = true;
  const scene = (id, length, pair, intent, layers, more = {}) => {
    const faces = first ? [face(look)] : [];
    first = false;
    const all = layers.flat(Infinity);
    return { id, length: s3(length), background: set.pairs[pair]?.[0] ?? pair, intent, layers: [...all.filter((l) => l.screen), ...faces, ...all.filter((l) => !l.screen)], ...more };
  };
  /** In Bit, a rig's page picture: rows of cells, typed. Give the job to the layer as `job`. */
  const screen = (rows, colour, ground) => { const job = { kind: 'screen', rows, w: (rows[0].length / 2) * CW, h: rows.length * CH, colour, ground }; jobs.push(job); return job; };
  const K = { W, H, screen, M, fps, theme, look, one, set, CW, CH, box, base, cap, fit, stand, type, word, note, run, tag, rect, sheet, rules, marks, plot, cells, fill, bar, count, figures, figureWidth, turn, slip, sky, scene, quiet: calm, label, ribbon, light, spine, creep: creepEase, pair: (p) => { const [ground, ink, hot, plate] = set.pairs[p]; return { ground, ink, hot, plate, note: theme === 'hockney' && p === 'd' ? look.onAccent : ink }; }, pick: (o) => o[theme] ?? o.page };

  // ---- once to collect, once to set
  compose(K);
  measured = await measure(look, wanted);
  jobs.length = 0; first = true;
  let scenes = compose(K);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  if (one) {
    const still = await typeset(look, [CW, CH], small, jobs.filter((j) => j.kind !== 'plot'), dir);
    for (const job of jobs) if (job.kind === 'plot') plotted(look, job, dir);
    scenes = scenes.map((s) => ({ ...s, layers: s.layers.map(({ job, ...l }) => (job ? { ...l, props: job.kind === 'screen' ? { ...l.props, src: still.get(job) } : { html: l.props.html.replace('url()', `url(${still.get(job)})`) } } : l)) }));
  } else for (const job of jobs) ({ plot: plotted, cells: celled }[job.kind] ?? raster)(look, job, dir);
  return film({ title: `${title} · Print · ${look.name}`, size: [W, H], fps, ...(poster ? { poster } : {}), ...(loop ? { loop } : {}), theme: filmTheme(look), scenes });
}

/** Ink boxes and advances of every run, at 1 em. */
async function measure(look, wanted) {
  const P = await press(look), out = new Map(), all = [...wanted.values()], probe = (t) => (t.length > 14 ? 100 : 200);
  const html = ({ text, kind }) => `<div style="${kind === 'mono' ? monoType(look, probe(text)) : displayType(look, probe(text))}">${text}</div>`;
  const widths = await P.measure(all.map(html));
  const { runs } = await P.rasterise({ width: 3000, height: 400, unit: 8, runs: all.map((r) => ({ html: html(r), x: 60, y: 60 })) });
  all.forEach((r, i) => { const [x0, y0, x1, y1] = runs[i].ink, p = probe(r.text); out.set(r.kind + '|' + r.text, { x0: (x0 - 60) / p, x1: (x1 - 60) / p, y0: (y0 - 60) / p, y1: (y1 - 60) / p, adv: widths[i] / p }); });
  await P.close();
  return out;
}

const pad = (i) => String(i).padStart(3, '0') + '.png';
/** Writes one picture, or links it to the last one when nothing changed. */
function keep(dir, i, key, data, last) {
  if (key === last.key) linkSync(new URL(pad(last.i), dir), new URL(pad(i), dir));
  else { writeFileSync(new URL(pad(i), dir), data()); last.key = key; last.i = i; }
}

/** Cells, dots and tiles: small palette pictures, shown enlarged. */
function raster(look, { file, w, h, colour, n, rate, holes, fine, tone, pitch, S, cols, rows }, root) {
  const dir = new URL(file + '/', root), { mark } = look.texture, last = {};
  const order = mark === 'tile' && !fine ? (c, r) => 0.1 + 0.8 * hash(c, r) : threshold64;
  mkdirSync(dir);
  for (let i = 0; i < n; i++) {
    const t = i / rate, out = new Uint8Array(cols * rows), seen = new Map();
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const col = Math.floor(x / S), row = Math.floor(y / S), key = row * 4096 + col;
      let v = seen.get(key);
      if (v === undefined) seen.set(key, (v = clamp(tone(Math.min(1, ((col + 0.5) * pitch) / w), Math.min(1, ((row + 0.5) * pitch) / h), t))));
      let ink;
      if (mark === 'cell') ink = v > order(col, row);
      else if (mark === 'tile') ink = !(v < 0.97 && (x % S === S - 1 || y % S === S - 1)) && v > order(col, row);
      else ink = v > dots[(y % DOT) * DOT + (x % DOT)];
      out[y * cols + x] = ink !== holes ? 1 : 0;
    }
    keep(dir, i, Buffer.from(out).toString('latin1'), () => indexedPng(cols, rows, out, [[0, 0, 0, 0], rgb(colour)]), last);
  }
}

/** Light on its lattice: one pixel a cell, shown enlarged. */
function celled(look, { file, w, h, colours, n, rate, pitch, cols, rows, level }, root) {
  const dir = new URL(file + '/', root), last = {}, palette = [[0, 0, 0, 0], ...through(colours, 255)];
  mkdirSync(dir);
  for (let i = 0; i < n; i++) {
    const out = new Uint8Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const v = level(((c + 0.5) * pitch) / w, ((r + 0.5) * pitch) / h, i / rate); out[r * cols + c] = v < 0 ? 0 : 1 + Math.round(clamp(v) * 254); }
    keep(dir, i, Buffer.from(out).toString('latin1'), () => indexedPng(cols, rows, out, palette), last);
  }
}

/** Free marks at full size: squares on whole pixels, dots and rings with four steps at the edge. */
function plotted(look, { file, w, h, colours, n, rate, draw }, root) {
  const dir = new URL(file + '/', root), last = {}, round = look.texture.mark === 'dot', palette = [[0, 0, 0, 0], ...colours.flatMap((c) => [64, 128, 191, 255].map((a) => [...rgb(c), a]))];
  mkdirSync(dir);
  for (let i = 0; i < n; i++) {
    const out = new Uint8Array(w * h);
    const set = (x, y, c, k) => { if (x < 0 || y < 0 || x >= w || y >= h || k < 0.125) return; const v = 1 + c * 4 + Math.min(3, Math.round(k * 4) - 1), at = y * w + x; if (k >= 0.875 || !out[at] || (out[at] - 1) % 4 < (v - 1) % 4) out[at] = v; };
    const box = (x, y, bw, bh, c = 0) => { const x0 = Math.max(0, Math.round(x)), x1 = Math.min(w, Math.round(x + bw)), y0 = Math.max(0, Math.round(y)), y1 = Math.min(h, Math.round(y + bh)); for (let yy = y0; yy < y1; yy++) out.fill(4 + c * 4, yy * w + x0, yy * w + Math.max(x0, x1)); };
    const ringed = (x, y, r, inner, c) => { for (let yy = Math.floor(y - r - 1); yy <= y + r + 1; yy++) for (let xx = Math.floor(x - r - 1); xx <= x + r + 1; xx++) { const d = Math.hypot(xx + 0.5 - x, yy + 0.5 - y); set(xx, yy, c, Math.min(clamp(r - d + 0.5), inner ? clamp(d - inner + 0.5) : 1)); } };
    /** A thick line through points, with round ends. */
    const stroke = (points, r, c = 0) => {
      const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
      for (let yy = Math.max(0, Math.floor(Math.min(...ys) - r - 1)); yy <= Math.min(h - 1, Math.max(...ys) + r + 1); yy++) for (let k = 1; k < points.length; k++) {
        const [ax, ay] = points[k - 1], [bx, by] = points[k];
        if (yy < Math.min(ay, by) - r - 1 || yy > Math.max(ay, by) + r + 1) continue;
        const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy || 1;
        for (let xx = Math.max(0, Math.floor(Math.min(ax, bx) - r - 1)); xx <= Math.min(w - 1, Math.max(ax, bx) + r + 1); xx++) { const u = clamp(((xx + 0.5 - ax) * dx + (yy + 0.5 - ay) * dy) / len); set(xx, yy, c, clamp(r - Math.hypot(xx + 0.5 - ax - dx * u, yy + 0.5 - ay - dy * u) + 0.5)); }
      }
    };
    draw({ box, stroke, disc: (x, y, r, c = 0) => ringed(x, y, r, 0, c), mark: (x, y, s, c = 0) => (s < 0.8 ? 0 : round ? ringed(x, y, s * 0.56, 0, c) : box(Math.round(x - s / 2), Math.round(y - s / 2), Math.round(s), Math.round(s), c)), ring: (x, y, s, t, c = 0) => { if (round) ringed(x, y, s / 2, s / 2 - t, c); else { box(x - s / 2, y - s / 2, s, t, c); box(x - s / 2, y + s / 2 - t, s, t, c); box(x - s / 2, y - s / 2, t, s, c); box(x + s / 2 - t, y - s / 2, t, s, c); } } }, i / rate, i);
    keep(dir, i, Buffer.from(out).toString('latin1'), () => indexedPng(w, h, out, palette), last);
  }
}

/**
 * Characters, drawn with the face itself. A cell is a character and a flag: 0 the character,
 * 1 the cell in reverse, 2 solid, 3 bare sheet, 4 the character on bare sheet.
 */
async function typeset(look, cell, small, jobs, root) {
  const still = new Map(), browser = await launch(), page = await browser.newPage();
  await page.setContent(`<!doctype html><style>${faceCss(look)}</style><canvas></canvas><p style="font:500 20px 'Martian Mono'">a</p>`);
  await page.evaluate(async () => {
    await Promise.all([...document.fonts].map((f) => f.load()));
    const cells = new Map();
    const cut = (key, cw, ch, ink, ground, holes) => {
      const id = [key, cw, ch, ink, ground, holes].join('|');
      if (cells.has(id)) return cells.get(id);
      const c = new OffscreenCanvas(cw, ch), g = c.getContext('2d'), f = key[1];
      g.font = `600 ${(cw * 1.55).toFixed(1)}px "Martian Mono"`; g.fontStretch = 'condensed'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      const put = () => g.fillText(key[0], cw / 2, ch * 0.76), fill = (col) => { g.fillStyle = col; g.fillRect(0, 0, cw, ch); }, punch = () => { g.globalCompositeOperation = 'destination-out'; put(); g.globalCompositeOperation = 'source-over'; };
      if (holes) { if (f === '0') { fill(ink); punch(); } else if (f === '1') { g.fillStyle = ink; put(); } }
      else if (f === '0') { g.fillStyle = ink; put(); } else if (f === '1') { fill(ink); punch(); } else if (f === '2') fill(ink); else { fill(ground); if (f === '4') { g.fillStyle = ink; put(); } }
      cells.set(id, c);
      return c;
    };
    window.draw = async ({ rows, w, h, cw, ch, ink, ground, holes }) => {
      const c = document.querySelector('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d');
      rows.forEach((row, r) => { for (let i = 0; i < row.length / 2; i++) { const key = row.slice(i * 2, i * 2 + 2); if (key === ' 0' && !holes) continue; if (key === '_0') continue; g.drawImage(cut(key, cw, ch, ink, ground, holes), i * cw, r * ch); } });
      return c.toDataURL('image/png').slice(22);
    };
    window.lines = async ({ xs, ys, w, h, cw, ch, ink }) => {
      const c = document.querySelector('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'), v = cut('|0', cw, ch, ink, ink, false), d = cut('-0', cw, ch, ink, ink, false), p = cut('+0', cw, ch, ink, ink, false);
      // `-` and `|` stand in the middle of their cell, so a crossing is a `+` on both.
      for (const y of ys) for (let x = 0; x < w; x += cw) g.drawImage(d, x, y - ch * 0.5);
      for (const x of xs) for (let y = 0; y < h; y += ch) g.drawImage(v, x - cw / 2, y);
      for (const x of xs) for (const y of ys) { g.clearRect(x - cw / 2, y - ch / 2, cw, ch); g.drawImage(p, x - cw / 2, y - ch * 0.5); }
      return c.toDataURL('image/png');
    };
  });
  const loose = (c, r, k) => RAMP[1 + Math.floor(hash(c * 3.1 + k * 17.7, r * 5.3 + k) * 9)];
  for (const job of jobs) {
    // A typed screen: one still picture of rows of cells.
    if (job.kind === 'screen') { still.set(job, 'data:image/png;base64,' + (await page.evaluate((o) => window.draw(o), { rows: job.rows, w: job.w, h: job.h, cw: cell[0], ch: cell[1], ink: job.colour, ground: job.ground, holes: false }))); continue; }
    if (job.kind === 'lines') { still.set(job, await page.evaluate((o) => window.lines(o), { ...job, name: undefined, cw: cell[0], ch: cell[1], ink: job.colour })); continue; }
    const dir = new URL(job.file + '/', root), last = {}, [cw, ch] = job.fine ? small : cell, cols = Math.ceil(job.w / cw), rows = Math.ceil(job.h / ch);
    mkdirSync(dir);
    for (let i = 0; i < job.n; i++) {
      let text;
      if (job.kind === 'turn') {
        const head = ((i + 1) / job.n) * (rows + 4);
        text = Array.from({ length: rows }, (_, r) => { const past = head - r; return Array.from({ length: cols }, (_, c) => (past <= 0 ? '_0' : past > 4 || hash(c, r + i * 7) < past / 4 ? ' 3' : loose(c, r, i) + '4')).join(''); });
      } else {
        const t = i / job.rate, turn = Math.floor(t * (job.roll ?? 5) + 1e-6), glyphs = job.text ? [...job.text] : null;
        text = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => {
          const v = clamp(job.tone(Math.min(1, ((c + 0.5) * cw) / job.w), Math.min(1, ((r + 0.5) * ch) / job.h), t));
          if (glyphs) return v <= 0.04 ? '_0' : glyphs[(((c + r + turn) % glyphs.length) + glyphs.length) % glyphs.length] + (job.flip || v >= 1.5 ? '1' : '0');
          return TONES[Math.round(v * (TONES.length - 1))];
        }).join(''));
      }
      let png;
      if (text.join('') !== last.key) png = await page.evaluate((o) => window.draw(o), { rows: text, w: job.w, h: job.h, cw, ch, ink: job.colour, ground: job.ground, holes: !!job.holes });
      keep(dir, i, text.join(''), () => Buffer.from(png, 'base64'), last);
    }
  }
  await browser.close();
  return still;
}
