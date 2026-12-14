// Small helpers the three builders share.
import { clamp, hash, mix, rgb, threshold } from './cells.mjs';
import { indexedPng } from './png.mjs';

/** An inline style string as the object a layer's `style.css` takes. */
export const css = (text) => Object.fromEntries(text.split(';').filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]));
export const px = (x, y, anchor = 'top-left') => ({ x: +x.toFixed(1), y: +y.toFixed(1), unit: 'px', anchor });

/**
 * Keys for one move of a value. An ease is one segment; `{ steps: n }` is n hard
 * jumps, for a look that does not ease at all.
 */
export function move(from, to, at, duration, ease) {
  if (ease?.steps) {
    const n = ease.steps, keys = [[at, from, 'linear']];
    for (let i = 1; i <= n; i++) {
      const t = at + (duration * i) / n;
      keys.push([+(t - 0.001).toFixed(4), from + ((to - from) * (i - 1)) / n, 'linear'], [+t.toFixed(4), from + ((to - from) * i) / n, 'linear']);
    }
    return keys.map(([t, v, e]) => [+t.toFixed(4), +v.toFixed(4), e]);
  }
  return [[+at.toFixed(4), +from.toFixed(4), 'linear'], [+(at + duration).toFixed(4), +to.toFixed(4), ease]];
}
/** Moves one after another; each starts from where the last one ended. */
export function path(start, ...moves) {
  const keys = [[0, start, 'linear']];
  let v = start;
  for (const [to, at, duration, ease] of moves) {
    for (const k of move(v, to, at, duration, ease)) {
      if (k[0] <= keys.at(-1)[0] && k[1] === keys.at(-1)[1]) continue;
      keys.push(k);
    }
    v = to;
  }
  return keys;
}

/**
 * Ink on a screen: a picture of marks in one colour, dense where `tone` (0..1 of
 * x, y) is high. The mark is the look's own: cells, squares, tiles or bits. Tiles drop out at
 * random at their own size; with an `order` they follow it, which is what a small tile needs.
 */
export function screen(look, width, height, colour, tone, order = threshold) {
  const { pitch, mark, grain = 3 } = look.texture, S = mark === 'cell' ? 1 : mark === 'dot' ? pitch / 2 : mark === 'tile' ? pitch / grain : 1;
  const unit = pitch / S, w = Math.ceil(width / unit), h = Math.ceil(height / unit), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const col = Math.floor(x / S), row = Math.floor(y / S), v = clamp(tone((col + 0.5) * S / w, (row + 0.5) * S / h));
      if (mark === 'cell' || mark === 'bit') { out[y * w + x] = v > order(col, row) ? 1 : 0; continue; }
      if (mark === 'tile') { const grout = v < 0.97 && (x % S === S - 1 || y % S === S - 1); out[y * w + x] = !grout && (order === threshold ? v > 0.15 + 0.8 * hash(col, row) : v > order(col, row)) ? 1 : 0; continue; }
      const grown = Math.floor(v * (S + 1)) + ((v * (S + 1)) % 1 > threshold(col, row) ? 1 : 0), from = Math.floor((S - grown) / 2);
      out[y * w + x] = x % S >= from && x % S < from + grown && y % S >= from && y % S < from + grown ? 1 : 0;
    }
  return { src: 'data:image/png;base64,' + indexedPng(w, h, out, [[0, 0, 0, 0], rgb(colour)]).toString('base64'), width: w * unit, height: h * unit };
}
export { mix };

/**
 * A snap: a jump on the beat that leaves a tenth of the way, then a short settle. Giant
 * letters that ease the whole way flash past every point they cross. Spread it into `path`.
 */
export const snapTo = (from, to, at, duration, ease, left = 0.1) => [[to + (from - to) * left, at - 0.017, 0.017, { steps: 1 }], [to, at, duration, ease]];

/**
 * A number as fixed cells, each as wide as the wider of its digit and a zero, so faces
 * without tabular figures hold still too. `shown` picks the glyphs to draw; `zero` draws
 * the zeros in their place. The first digit stands against the second: a narrow 1 in a wide
 * cell would leave a hole inside the number.
 */
export function numberHtml(text, shown = null, zero = false) {
  const glyph = (c, on, end) => `<b style="grid-area:1/1;${end ? 'justify-self:end;' : ''}font-weight:inherit;${on ? '' : 'visibility:hidden'}">${c}</b>`;
  return `<div style="display:inline-flex;align-items:baseline;font-variant-numeric:tabular-nums;white-space:pre">${[...text].map((c, i) => {
    const on = !shown || shown.includes(i);
    if (!/\d/.test(c)) return `<span style="${on ? '' : 'visibility:hidden'}">${c}</span>`;
    return `<span style="display:inline-grid;justify-items:center;height:1.1em;line-height:1.1em;vertical-align:bottom;padding:0 .01em">${c === '0' ? glyph('0', on) : glyph('0', on && zero) + glyph(c, on && !zero, i === 0)}</span>`;
  }).join('')}</div>`;
}

/**
 * A count for type that fills the frame. Every digit rolls once, from 0 to its value,
 * right to left. fx/odometer passes every number on the way, which at this size flashes
 * about twenty times a second. Each digit is the whole number with the other glyphs hidden:
 * no measuring, no drift. With `empty` there are no zeros first: the number assembles itself.
 */
export function counter(id, value, { place, style = {}, color, at = 0, duration = 0.55, stagger = 0.06, ease = 'cubic.inOut', group = true, hard = false, pad = '0em', empty = false }) {
  const text = group ? value.toLocaleString('en-US') : String(value), last = text.length - 1, all = [...text].map((c, i) => i);
  const rolls = all.filter((i) => /[1-9]/.test(text[i])), still = all.filter((i) => !rolls.includes(i));
  const one = (name, html, more = {}) => ({ id: name, use: 'el/html', props: { html }, place, style: { align: 'left', css: { ...style, color, '--m-mask-pad': pad } }, ...more });
  if (empty) return all.filter((i) => text[i] !== ',').map((i) => one(`${id}-digit-${i}`, numberHtml(text, text[i + 1] === ',' ? [i, i + 1] : [i]), { at: +(at + (last - i) * stagger).toFixed(3), enter: hard ? { move: 'fade', duration: 0.01, ease: 'linear' } : { move: 'mask-up', duration, ease } }));
  return [
    ...(still.length ? [one(`${id}-still`, numberHtml(text, still))] : []),
    ...rolls.flatMap((i) => {
      const go = +(at + (last - i) * stagger).toFixed(3);
      const turn = hard ? { move: 'fade', duration: 0.01, ease: 'linear' } : { move: 'mask-up', duration, ease };
      return [one(`${id}-zero-${i}`, numberHtml(text, [i], true), { exit: { ...turn, at: go } }), one(`${id}-digit-${i}`, numberHtml(text, [i]), { at: go, enter: turn })];
    }),
  ];
}
