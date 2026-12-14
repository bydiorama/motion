// Post Carousel. Four slides, shown twice: swiped under a spine, then as posters. The light cut of
// each theme's face, one very large word or number on empty ground, small mono capitals, and one
// effect: the homepage's folded ribbon of light on its square lattice. It comes out of the sheet
// itself and keeps clear of the type. On the last two sheets it runs through the bars of the chart,
// where a row of squares is one hour.
//
// Faces, margins, labels, colours and the ribbon are the kit's: `quiet` in kit.mjs.
// Edit here: the copy, the twelve values and the four sheets.
import { clamp, path, print, smooth } from './kit.mjs';

const copy = { tag: 'Example', cover: ['Data,', 'finally in', 'one place.'], swipe: 'Swipe →', lead: ['Reporting time', 'fell by'], from: ['From 100', 'hours to'], a: 'hours a month.', span: ['January', 'to December'], handle: 'northwind.data' };
const data = [100, 97, 96, 98, 93, 91, 92, 88, 86, 87, 83, 82], months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], change = Math.round(100 * (1 - data.at(-1) / data[0]));

export default await print('post', { title: 'Post Carousel', size: [1080, 1350], fps: 30, poster: 3.6, quiet: true }, (K) => {
  const { W, H, fit, one, label, quiet: { room, cell, sheets } } = K, colours = ['a', 'b', 'c', 'd'].map((k) => sheets[k]);

  /** One pull of four sheets. With a spine the sheets run under it; without, they are posters and the block changes ends. */
  const pass = ({ axis, hold, turn, length, spine }) => {
    const D = axis === 'x' ? W : H, frame = (t) => Math.round(t * 30) / 30, starts = [1, 2, 3].map((j) => frame(j * hold + (j - 1) * turn)), rest = (k) => (k ? starts[k - 1] + turn : 0), due = (k) => (k ? starts[k - 1] : 0), after = (k) => (k < 3 ? starts[k] + (one ? 0.1333 : 0.2) : length);
    // Pulled upwards, level bands flicker as they settle, so there the last pose is within one band of its place.
    const pull = (from, to, at) => { const keys = K.slip(from, to, at); if (axis === 'y' && !one) keys[0][0] = to + (from - to) * 0.018; return keys; };
    // Every pose is due half a millisecond before its frame, so that layers with clocks of their own move together.
    const ride = (k, l) => {
      const at = l.at ?? 0, done = starts.filter((s) => s < at - 1e-6).length, keys = path((k - done) * D, ...starts.map((s, j) => pull((k - j) * D, (k - j - 1) * D, s - at)).slice(done).flat());
      return { ...l, at, tracks: { ...l.tracks, [axis]: keys.map(([t, v, e]) => [Math.max(0, +(t - 5e-4).toFixed(4)), v, e]).filter(([t], i, all) => !i || t > all[i - 1][0]) } };
    };
    const X = spine ? room.spine : 0, w = W - X, pad = spine ? room.beside : room.pad, x = X + pad, out = [];
    const span = (k) => ({ at: due(k), length: after(k) - due(k) }), light = (id, k, box, how) => K.light(id, colours[k], box, { ...span(k), ...how });
    /** Lit bars: the sheet's `solid` colours from a resting level up, where the ribbon passes. `top(u, t)` is how much of the box, from above, is left out. */
    const bars = (id, k, box, { top = () => 0, length = after(k) - due(k) - (one ? 0.1 : 0.0334), ...how }) => {
      const lit = K.ribbon(how), rest = one ? 0.36 : 0;
      return K.cells(id, { ...box, colours: colours[k].solid, ground: colours[k].ground, pitch: cell, at: due(k), length, level: (u, v, t) => { const out = top(u, t); return out < 0 || v < out ? (one ? 0 : -1) : rest + (1 - rest) * lit(box.x + u * box.w, box.y + v * box.h, t); } });
    };

    // 1 · the cover: one word, and the rest of the line at a third of it
    {
      const c = colours[0], big = fit(copy.cover[0], { w: w - 2 * pad }), next = Math.round(big * 0.36), cap = K.cap(), lead = big * 0.17, down = next * 0.26;
      const need = cap * big + lead + cap * next + next * 1.04 + down, top = spine ? pad + 10 : H - pad - need - 100, y1 = top + cap * big, wide = fit(copy.cover[2], { w: 1000 });
      const words = [[X, top, W, y1 + big * 0.12], [X, y1, x + (1000 * next) / wide + 10, top + need], [X, H - 96, W, H]];
      out.push(...[K.rect('sheet-0', { x: 0, y: 0, w: W, h: H, colour: c.ground }), ...light('cover-light', 0, { x: X, y: 0, w, h: H }, { clear: words, ...(spine ? { cx: 830, cy: 1010, rx: 330, ry: 270, phase: 0.6 } : { cx: 760, cy: 250, rx: 340, ry: 270, phase: 2.2 }) }),
        ...K.type('cover-0', copy.cover[0], { x, y: y1, size: big, colour: c.ink, show: 'rise', at: 0.05 }),
        ...copy.cover.slice(1).map((t, i) => K.type('cover-' + (i + 1), t, { x, y: y1 + lead + next * cap + i * next * 1.04, size: next, colour: c.ink, show: 'rise', at: 0.25 + i * 0.1 })).flat(),
        ...label('tag', copy.tag, { x: W - pad, align: 'right', y: H - 74, colour: c.ink }), ...(spine ? label('swipe', copy.swipe, { x, y: H - 74, colour: c.ink, at: 0.5 }) : [])].map((l) => ride(0, l)));
    }
    // 2 · the number
    {
      const c = colours[1], text = change + '%', big = fit(text, { w: w - 2 * pad }), y0 = spine ? pad + 100 : H - pad - K.cap() * big - 8, y1 = y0 + K.cap() * big + (spine ? 20 : 0), lead = spine ? pad - 6 : y0 - 130;
      out.push(...[K.rect('sheet-1', { x: 0, y: 0, w: W, h: H, colour: c.ground }), ...light('change-light', 1, { x: X, y: spine ? 600 : 0, w, h: spine ? H - 600 : 760 }, { clear: [[X, lead, W, y1 + 20]], soft: 190, ...(spine ? { cx: 620, cy: 1060, rx: 470, ry: 250, phase: 3.4, lean: 0.2 } : { cx: 600, cy: 260, rx: 500, ry: 250, phase: 4.6, lean: 0.2 }) }),
        ...label('lead', copy.lead.join('\n'), { x, y: lead, colour: c.ink }), ...K.type('change', text, { x, y: y1, size: big, colour: c.ink, show: 'cut' })].map((l) => ride(1, l)));
    }
    // 3 · the sentence round its number, over two bars: a hundred hours flat, eighty-two lit
    {
      const c = colours[2], text = String(data.at(-1)), unit = spine ? 4.2 : 4.5, top = pad - 6, big = fit(text, { w: (w - 2 * pad) * 0.78, h: H - data[0] * unit - top - 124 - 190 }), y1 = top + 124 + K.cap() * big, half = Math.round(w / 2), hA = Math.round(data[0] * unit), hB = Math.round(data.at(-1) * unit);
      out.push(...[K.rect('sheet-2', { x: 0, y: 0, w: W, h: H, colour: c.ground }), ...label('from', copy.from.join('\n'), { x, y: top, colour: c.ink }), ...K.type('hours', text, { x, y: y1, size: big, colour: c.ink, show: 'cut' }), ...label('unit', copy.a, { x, y: y1 + 36, colour: c.ink }),
        K.rect('step-a', { x: X, y: H - hA, w: half, h: hA, colour: c.flat }), ...bars('step-b', 2, { x: X + half, y: H - hB, w: w - half, h: hB }, { cx: 800, cy: H - 170, rx: 250, ry: 190, phase: 1.2 }),
        ...label('span-a', copy.span[0], { x, y: H - hA - 62, colour: c.ink }), ...label('span-b', copy.span[1], { x: X + half + (spine ? 24 : pad), y: H - hB - 62, colour: c.ink })].map((l) => ride(2, l)));
    }
    // 4 · the year: twelve bars from zero. They start at January's hundred and drop to their own hours.
    {
      const c = colours[3], part = one ? K.CW : cell, col = Math.floor(w / 12 / part) * part, left = X + Math.round((w - 12 * col) / 2), y = 210, h = one ? 990 : 1000;
      const hours = (m, t) => { const k = smooth((t - 0.4 - m * 0.06) / 0.45); return data[0] + (data[m] - data[0]) * (one ? Math.round(k * 3) / 3 : k); };
      const top = (u, t) => { const m = Math.min(11, Math.floor(u * 12)); return (u * 12 - m) * col > col - part ? -1 : 1 - Math.round(hours(m, t)) / 100; };
      out.push(...[K.rect('sheet-3', { x: 0, y: 0, w: W, h: H, colour: c.ground }), ...bars('year', 3, { x: left, y, w: 12 * col, h }, { top, length: length - due(3) - (one ? 0.1 : 0.0334), cx: X + w * 0.56, cy: 700, rx: 420, ry: 430, phase: 0.4 }),
        ...months.map((m, i) => label('month-' + i, m, { x: left + (i + 0.5) * col - part / 2, align: 'center', y: y + h + 28, size: one ? 32 : 29, colour: c.ink })).flat(), ...data.map((v, i) => label('value-' + i, String(v), { x: left + (i + 0.5) * col - part / 2, align: 'center', y: y - 64, size: one ? 32 : 29, colour: c.ink })).flat()].map((l) => ride(3, l)));
    }
    // The spine carries the mark, the handle and the page. It changes colour with the sheet, at once.
    if (spine) colours.forEach((c, k) => out.push(...K.spine(k, c, [[copy.handle, H / 2 - 250, 500, 'center'], [`0${k + 1}/04`, H - 244, 200, 'flex-start']], k ? { at: due(k), enter: { move: 'fade', duration: 0.01, ease: 'linear' } } : {})));
    return out;
  };

  return [
    K.scene('post', 10.6, colours[0].ground, 'A swipe pulls four quiet sheets under a narrow spine.', pass({ axis: 'x', hold: 1.85, turn: 0.8, length: 10.6, spine: true })),
    K.scene('posters', 9.9, colours[0].ground, 'The same sheets without the spine, full bleed, pulled upwards.', pass({ axis: 'y', hold: 1.55, turn: 0.8, length: 9.9, spine: false })),
  ];
});
