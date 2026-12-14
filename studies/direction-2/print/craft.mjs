// Route B, Print: the Craft Reel `blocks` scene and its count.
//
// Nothing here is a background. Three flat sheets slide over each other on their
// rules, each printed with a word far too big to read. On the beat each word snaps
// to the full measure and its second plate falls into register. Then a hard cut to
// the count, set as a ruled table. The halftone is ink, only ever inside a letter
// or a bar.
//
// Edit here: the words, the shots and how each look prints. Colour, faces and
// screens are in ../themes.mjs.
import { film, layer } from '@bydiorama/motion/build';
import { displayType, face, filmTheme, monoType, themes } from '../themes.mjs';
import { press } from '../lib/raster.mjs';
import { counter, css, numberHtml, path, px, screen, snapTo } from '../lib/film.mjs';
import { clamp, smooth, threshold64 } from '../lib/cells.mjs';

const W = 1920, H = 1080, FPS = 60, M = 32; // M: the outer margin of the sheet
const words = ['Brand.', 'Product.', 'Motion.'];
const shots = [1560, 2352, 2016, 3720, 2832], highlight = 3;

// The current cut's clock: blocks in by 0.8 s, words by 1.6 s, the cut at 3.03 s.
const SNAP = 0.8, CUT = 3.0333, END = 5.95;

/**
 * How a look prints. `sheets` are ground and ink per band, `plate` the colour of
 * the plate that lands late, `from` where a sheet comes from, `ink` how its word
 * is uncovered, `slide` and `snap` the two moves, `count` the colours of the table. `crop` is each word's scale and
 * shift on its sheet before the snap: it hangs from the rule, and the next sheet
 * and the frame cut the rest. A sheet that comes from the side keeps shift 0.
 */
const job = (look) => ({
  page: {
    sheets: [[look.raised, look.ink], [look.support, look.onSupport], [look.accent, look.onAccent]], plate: [look.support, look.accent, look.support],
    from: [W, 0], slide: ['quint.inOut', 0.6], ink: 'wipe-right', snap: ['expressive.out', 0.5], offset: [26, 0],
    count: { ground: look.accent, ink: look.onAccent, bar: look.support, hot: look.onAccent, plate: look.support }, crop: [[2.9, 0], [2.35, 0], [3.4, 0]],
  },
  paper: {
    sheets: [[look.raised, look.ink], [look.support, look.onSupport], [look.accent, look.raised]], plate: [look.accent, look.ink, look.ink],
    from: [0, H], slide: ['cubic.inOut', 0.6], ink: 'wipe-up', snap: ['snap.out', 0.5], offset: [-16, 14],
    count: { ground: look.raised, ink: look.ink, bar: look.support, hot: look.accent, plate: look.accent }, crop: [[2.9, 0], [2.7, -1180], [3, -1240]],
  },
  hockney: {
    sheets: [[look.ground, look.ink], [look.accent, look.onAccent], [look.page, look.ground]], plate: [look.support, look.ground, look.accent],
    from: [0, -H], slide: [{ spring: { duration: 0.55, bounce: 0.22 } }, 0.55], ink: 'wipe-down', snap: [{ spring: { duration: 0.5, bounce: 0.34 } }, 0.5], offset: [18, 18],
    count: { ground: look.ground, ink: look.ink, bar: look.accent, hot: look.page, plate: look.accent }, crop: [[2.6, -1420], [2.5, -60], [2.8, -1500]],
  },
  bit: {
    sheets: [[look.ground, look.ink], [look.ink, look.ground], [look.ground, look.ink]], plate: [look.ink, look.ground, look.ink],
    from: [W, 0], slide: [{ steps: 4 }, 0.2667], snap: [{ steps: 3 }, 0.15], offset: [60, 0],
    count: { ground: look.ink, ink: look.ground, bar: look.ground, hot: look.ground, plate: look.ground }, crop: [[2.9, 0], [2.4, 0], [3.3, 0]],
  },
})[Object.keys(themes).find((k) => themes[k] === look)];

export async function craft(name) {
  const look = themes[name], set = job(look), { stagger } = look.motion, one = look.texture.mark === 'bit';
  const step = Math.max(0.1, stagger * 1.5), rule = one ? 6 : 2;

  // ---- measure the words: each stands with its baseline on the foot of its band
  const P = await press(look);
  const probe = 200, html = (s) => `<div style="${displayType(look, probe)}">${s}</div>`;
  const boxes = (await P.rasterise({ width: 1900, height: 400, unit: 4, runs: [...words, '12,480'].map((w) => ({ html: html(w), x: 60, y: 60 })) })).runs.map(({ ink: [x0, y0, x1, y1] }) => ({ x0: (x0 - 60) / probe, x1: (x1 - 60) / probe, y0: (y0 - 60) / probe, y1: (y1 - 60) / probe }));
  const digits = (await P.rasterise({ width: 1900, height: 400, unit: 4, runs: [{ html: html('1480'), x: 60, y: 60 }] })).runs[0].ink;
  const [tabular] = await P.measure([`<div style="${displayType(look, 100)}">${numberHtml('12,480')}</div>`]);
  await P.close();
  const band = H / 3, widest = Math.max(...boxes.slice(0, 3).map((b) => b.x1 - b.x0)), cap = Math.max(...boxes.slice(0, 3).map((b) => b.y1 - b.y0));
  const size = Math.floor(Math.min((W - 2 * M) / widest, (band - 14) / cap));
  const lines = words.map((text, i) => {
    const b = boxes[i], right = i === 1 && (b.x1 - b.x0) * size > W * 0.8;
    const x = right || i !== 1 ? M - b.x0 * size : W - M - b.x1 * size;
    // Round letters overshoot, so the foot is a hair below the band and the next sheet trims it.
    return { text, x, y: (i + 1) * band - b.y1 * size + size * 0.012, width: (b.x1 - b.x0) * size, right: x + b.x1 * size };
  });

  // ---- scene 1
  const sheets = words.flatMap((_, i) => {
    const [ground, ink] = set.sheets[i], top = i * band, t0 = i * step, [dx, dy] = set.from, [ease, dur] = set.slide;
    const slideX = [dx, 0, t0, dur, ease], l = lines[i], [scale, cx] = set.crop[i], cy = top + rule + 6 - l.y - boxes[i].y0 * size * scale, snapAt = SNAP + i * step, [snapEase, snapDur] = set.snap;
    // The grid: six columns ruled in the sheet's own ink, and the rule the sheet runs on.
    const grid = `linear-gradient(to right,color-mix(in srgb,${ink} ${one ? 100 : 22}%,transparent) ${one ? 0 : 1.5}px,transparent 0) ${M}px 0/${(W - 2 * M) / 6}px 100%`;
    const along = (x0, y0) => ({
      x: path(dx + x0, [x0, t0, dur, ease], ...(x0 ? [[0, snapAt, snapDur, snapEase]] : [])),
      y: path(dy + y0, [y0, t0, dur, ease], ...(y0 ? [[0, snapAt, snapDur, snapEase]] : [])),
    });
    const type = (id, colour, extra, tracks, fill, more = {}) => layer(id, fill ? 'el/html' : 'el/text', {
      props: fill ? { html: `<div style="${displayType(look, size)};color:transparent;background:url(${fill.src}) 0 0/${fill.width}px ${fill.height}px;image-rendering:pixelated;-webkit-background-clip:text;background-clip:text;padding:0 .06em .2em 0">${l.text}</div>` } : { text: l.text },
      place: px(l.x, l.y), style: { css: { ...css(displayType(look, size)), color: colour, 'transform-origin': '0 0', ...extra } }, tracks, ...more,
    });
    const left = one ? 1 : 0.1, snap = (from, to, at, dur = snapDur) => snapTo(from, to, at, dur, snapEase, left);
    const grow = { scale: path(scale, ...snap(scale, 1, snapAt)) };
    const { x, y } = along(cx, cy);
    const [ox, oy] = set.offset, late = snapAt + (one ? 0.1 : 0.28);
    const plate = { x: path(dx + cx, [cx, t0, dur, ease], ...snap(cx, ox, snapAt, snapDur * 0.5), [0, late, one ? 0.1 : 0.3, one ? { steps: 1 } : 'snap.out']), y: path(dy + cy, [cy, t0, dur, ease], ...snap(cy, oy, snapAt, snapDur * 0.5), [0, late, one ? 0.1 : 0.3, one ? { steps: 1 } : 'snap.out']), ...grow, opacity: [[0, 0, 'linear'], [snapAt, 0, 'linear'], [snapAt + 0.02, 1, 'linear'], [late + 0.4, 1, 'linear'], [late + 0.42, 0, 'linear']] };
    // The last word is the halftone: solid at its foot, opening towards the top right. Bit draws it
    // in 4 px cells and 64 steps, so the ramp is a ramp and the letters keep their edges. Cells of
    // 3 px turn into a coarse false pattern when the film is scaled to a phone's width.
    // Hockney sets it in 10 px tiles with a 2 px joint, a third of its usual tile, in the same order.
    const tile = look.texture.mark === 'tile', fine = one ? { ...look, texture: { ...look.texture, pitch: 4 } } : tile ? { ...look, texture: { ...look.texture, pitch: 10, grain: 2 } } : look;
    const ink2 = i === 2 ? screen(fine, l.width + size * 0.2, size * 1.2, ink, (u, v) => (one ? 0.62 : 0.6) + 0.9 * clamp(v - 0.1) - (one ? 0.72 : 0.5) * u * (1 - v) + (one ? 0.2 * smooth(1 - u) : 0.12), one || tile ? threshold64 : undefined) : null;
    // A sheet slides in empty and the word is uncovered where it stands. Letters this size that
    // rode in on the sheet would flash past every point on the way. Bit jumps, so it can ride.
    const w0 = +(t0 + dur * 0.62).toFixed(3), back = (from) => path(from, ...(from ? snap(from, 0, snapAt - w0) : []));
    const inked = one ? type('word-' + (i + 1), ink, {}, { x, y, ...grow }, ink2)
      : type('word-' + (i + 1), ink, {}, { x: back(cx), y: back(cy), scale: path(scale, ...snap(scale, 1, snapAt - w0)) }, ink2, { at: w0, enter: { move: set.ink, duration: 0.42, ease: 'cubic.inOut' } });
    const note = layer('note-' + (i + 1), 'el/html', {
      at: snapAt + 0.1, props: { html: `<div style="${monoType(look, 40, { leading: 1.12 })};color:${ink}">${i + 1}/${words.length}</div><div style="${monoType(look, 40, { leading: 1.12 })};color:${ink}">frame ${String(Math.round(snapAt * FPS)).padStart(3, '0')}</div>` },
      enter: one ? { move: 'fade', duration: 0.02 } : { move: 'wipe-right', duration: 0.35, ease: 'snap.out' }, style: { align: i === 1 ? 'left' : 'right' },
      place: i === 1 && l.right > W - 255 ? px(0, 0) : px(W - M, top + 20, 'top-right'),
    });
    if (i === 1 && l.right > W - 255) note.place = px(noteGap(look, lines[1], size), top + 20);
    return [
      layer('sheet-' + (i + 1), 'el/html', {
        props: { html: `<div style="width:${W}px;height:${H}px;box-sizing:border-box;background:${one ? ground : `${grid},${ground}`};${i ? `border-top:${rule}px solid ${one ? set.sheets[i][1] : ink}` : ''}"></div>` },
        place: px(0, top), tracks: { x: path(dx, [0, t0, dur, ease]), y: path(dy, [0, t0, dur, ease]) },
      }),
      type('plate-' + (i + 1), set.plate[i], {}, plate),
      inked,
      note,
    ];
  });

  // ---- scene 2: a ruled table under a number as wide as the sheet
  const c = set.count, digitTop = (digits[1] - 60) / probe, digitFoot = (digits[3] - 60) / probe;
  const nsize = Math.floor(Math.min(((W - 2 * M) / tabular) * 97, 440 / (digitFoot - digitTop)));
  const tableTop = 600, rowH = (H - tableTop) / shots.length, barX = 336, barW = W - barX - M - 220, longest = Math.max(...shots);
  const numberY = 34 - digitTop * nsize;
  const [slideEase, slideDur] = set.slide;
  const bars = shots.flatMap((v, i) => {
    const y = tableTop + i * rowH, w = Math.round((v / longest) * barW), hot = i === highlight, at = 0.1 + i * step * 0.7;
    const fill = screen(look, w, rowH, hot ? c.hot : c.bar, hot ? () => 1 : (u) => (one ? [0.3, 0.5, 0.38, 1, 0.62][i] : 1));
    const inked = hot && !one ? screen(look, w, rowH, c.hot, (u) => 1.12 - 0.75 * u) : fill;
    const paint = one || hot ? `url(${inked.src}) 0 0/${inked.width}px ${inked.height}px` : c.bar;
    return [
      layer('rule-' + (i + 1), 'el/html', { props: { html: `<div style="width:${W}px;height:${rule}px;background:${c.ink}"></div>` }, place: px(0, y) }),
      layer('bar-' + (i + 1), 'el/html', {
        props: { html: `<div style="width:${w}px;height:${rowH - rule}px;background:${paint};image-rendering:pixelated"></div>` }, place: px(barX, y + rule),
        at, enter: one ? undefined : { move: 'wipe-right', duration: 0.7, ease: typeof slideEase === 'string' ? slideEase : 'expressive.out' },
        ...(one ? { tracks: { x: path(-W, [0, 0, 0.4, { steps: 6 }]) } } : {}),
      }),
      layer('value-' + (i + 1), 'el/html', {
        props: { html: `<div style="${monoType(look, 56, { leading: 1 })};color:${c.ink}">${v.toLocaleString('en-US')}</div>` }, place: px(barX + w + 22, y + rowH / 2 + rule / 2, 'left'),
        at, tracks: { x: path(-w, [0, 0, one ? 0.4 : 0.7, one ? { steps: 6 } : typeof slideEase === 'string' ? slideEase : 'expressive.out']) },
      }),
      layer('shot-' + (i + 1), 'el/html', {
        props: { html: `<div style="box-sizing:border-box;width:${barX}px;height:${rowH - rule}px;padding-left:${M}px;display:flex;align-items:center;background:${c.ground};color:${c.ink};${monoType(look, 56, { leading: 1 })}">Shot ${i + 1}</div>` }, place: px(0, y + rule),
      }),
    ];
  });

  return film({
    title: `Print · Craft blocks · ${look.name}`,
    size: [W, H], fps: FPS, poster: 2.4, theme: filmTheme(look),
    scenes: [
      { id: 'blocks', length: CUT, background: look.ground, intent: 'Three flat sheets slide over each other; their words snap from a crop to the full measure.', layers: [face(look), ...sheets] },
      {
        id: 'numbers', length: END - CUT, background: c.ground, intent: 'Hard cut: the count as wide as the sheet, over a ruled table of five shots.',
        layers: [
          face(look),
          ...counter('count', 12480, { at: 0.03, duration: 0.42, stagger: one ? 0.08 : 0.07, hard: one, ease: typeof slideEase === 'string' ? slideEase : 'cubic.inOut', place: px(M - ((digits[0] - 60) / probe) * nsize * 0.9, numberY), color: c.ink, style: css(displayType(look, nsize)) }),
          layer('unit', 'el/html', { props: { html: `<div style="box-sizing:border-box;width:${barX}px;height:74px;padding:4px 0 0 ${M}px;text-align:left;background:${c.ground};color:${c.ink};${monoType(look, 56, { leading: 1 })}">frames</div>` }, place: px(0, tableTop - 74) }),
          ...bars.filter((l) => l.id.startsWith('value')), ...bars.filter((l) => l.id.startsWith('bar')), ...bars.filter((l) => l.id.startsWith('shot')), ...bars.filter((l) => l.id.startsWith('rule')),
        ],
      },
    ],
  });
}
/** The second word runs the full measure, so its note sits over the low letters. */
function noteGap(look, l, size) { return l.x + size * { Aspekta: 0.72, Spectral: 0.78, 'Host Grotesk': 0.76, 'Martian Mono': 0.62 }[look.display.family]; }
