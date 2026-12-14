// Showcase in Print. The content is a vocabulary, so the film is a dictionary: a thumb index
// runs down the edge of every page and its tab steps to the letter the page is about. The
// library's 112 entries are 112 cells, its names are columns, its formula is a sum in a ledger.
//
// Edit here: the counts, the names, the steps. How a theme prints is in kit.mjs.
import { clamp, path, print, smooth } from './kit.mjs';

const counts = [[94, 'primitives'], [7, 'styles'], [11, 'narratives']], total = counts.reduce((a, [n]) => a + n, 0);
const names = ['scene/hero-object', 'transition/dive-in', 'type/per-word-restyle', 'scene/marquee-wall', 'type/word-build', 'scene/mosaic', 'scene/end-card', 'transition/step-wipe', 'transition/beat-cut', 'type/split-flap', 'type/typed-title', 'scene/zoomed-ui', 'type/writing-ticker', 'ui/prompt-typing', 'rig/tumbling-object', 'transition/curtain', 'ui/cursor-click', 'rig/orbit-ring', 'ui/tour-hold', 'ui/collab-cursors', 'texture/dither', 'rig/flip-ticker', 'ui/streamed-result', 'type/word-roller', 'transition/torn-edge', 'rig/rolodex', 'scene/grid-wall', 'texture/ascii', 'texture/halftone-field', 'type/focus-blur', 'type/scramble', 'type/echo'], picked = 'transition/blur-dissolve';
const tiles = ['Aa', 'scene', 'fx', 'transition', '3D', 'type', '→', 'rig', 'ui', 'texture', '↻', 'style'];
const steps = [['draft', 'one observation'], ['specified', 'seen twice,\nor designed'], ['recipe', 'code exists'], ['tested', 'rendered\nand approved']], sum = ['narrative', 'style', 'brand'];

export default await print('showcase', { title: 'Showcase', size: [1920, 1080], fps: 60, poster: 23, loop: true }, (K) => {
  const { H, M, pair, fit, one } = K, EDGE = 72, W = K.W - EDGE, full = W - 2 * M, scenes = [], [ease] = K.set.slide;
  const open = K.pick({ page: 'd', paper: 'a', hockney: 'c', bit: 'a' }), tabs = pair(K.pick({ page: 'a', paper: 'd', hockney: 'b', bit: 'b' })), tab = H / 26, flag = pair(K.pick({ page: 'c', paper: 'c', hockney: 'a', bit: 'a' }));
  /** The thumb index. It stays over every cut; its tab goes to the page's letter. */
  let was = 'F';
  const index = (letter, t = 0.02) => {
    const y = (l) => (l.charCodeAt(0) - 65) * tab, from = y(was);
    was = letter;
    return [
      K.rect('edge', { x: W, y: 0, w: EDGE, h: H, colour: tabs.ground, html: Array.from({ length: 26 }, (_, i) => `<span style="position:absolute;left:0;width:100%;text-align:center;top:${(i * tab + tab / 2).toFixed(1)}px;transform:translateY(-50%);font:500 30px/1 var(--m-font-mono);color:${tabs.ink}">${String.fromCharCode(65 + i)}</span>`).join('') }),
      K.rect('tab', { x: W, y: 0, w: EDGE, h: Math.ceil(tab), colour: flag.ground, tracks: { y: path(from, [y(letter), t, one ? 0.2667 : 0.4, one ? ease : 'expressive.out']) } }),
      K.rect('tab-letter', { x: W, y: y(letter), w: EDGE, h: Math.ceil(tab), colour: 'transparent', at: +(t + 0.25).toFixed(2), html: `<span style="position:absolute;left:0;width:${EDGE}px;text-align:center;top:50%;transform:translateY(-50%);font:500 34px/1 var(--m-font-mono);color:${flag.ink}">${letter}</span>` }),
    ];
  };
  const band = 232, cut = (id, length, pairName, intent, layers) => scenes.push(K.scene(id, length, pairName, intent, layers));
  /** The sentence of a page, to the measure, on its foot. */
  const foot = (text, colour, ground, at = 0.1) => { const size = fit(text, { w: full }); return [K.rect('foot', { x: 0, y: H - band, w: W, h: band, colour: ground }), K.rules('foot-rule', { ys: [K.CH / 2], x: 0, y: H - band - K.CH / 2, w: W, h: K.CH, colour, soft: 1 }), K.type('caption', text, { y: H - band / 2 + (K.cap() * size) / 2, size, colour, at, rate: 0.02 })]; };

  // 1 · V: the headword and its definition
  {
    const L = 3.2, p = pair(open), size = fit('vocabulary', { w: full }), small = 150 / K.cap(), y = 660;
    cut('title', L, open, 'A dictionary page: the headword snaps to the measure between the words around it.', [
      K.word('vocabulary', 'vocabulary', { y, size, colour: p.hot, plate: p.plate, ground: p.ground, snapAt: 0.8, len: L, crop: { s: 2.7, x: -260, y: 260, dx: -140 }, tone: (u, v, t) => 1.22 - 0.72 * smooth(1 - Math.abs(u - 0.6 * t + 0.12) / 0.25) }),
      K.type('before', 'A shared', { y: 60 + 60 + 150, size: small, colour: p.ink, at: 0.9 }),
      K.type('after', 'for motion video', { x: W - M - 24, align: 'right', y: 660 + 40 + 0.2 * size + 150, size: small, colour: p.ink, at: 1.05 }),
      K.note('eyebrow', 'Motion Library · v0.4', { y: 30, colour: p.ink, at: 0.95 }),
      K.note('sub', 'Named moves, our own styles, repeatable renders.', { y: H - 78, size: 44, colour: p.ink, at: 1.35 }),
      index('V', 0.3),
    ]);
  }

  // 2 · E: one cell per entry; each count is as tall as the page
  {
    const C = 14, R = 8, cw = W / C, ch = H / R, parts = [1.15, 0.85, 0.9, 1.1], seen = K.pick({ page: ['b', 'c', 'a'], paper: ['b', 'c', 'a'], hockney: ['a', 'b', 'c'], bit: ['b', 'a', 'b'] });
    const ink = K.pick({ page: [pair('a').ground, pair('b').ground, pair('b').ground], paper: [pair('a').ink, pair('a').ink, pair('c').ground], hockney: [K.look.support, pair('a').ground, K.look.support], bit: [pair('b').ink, pair('a').ink, pair('b').ink] });
    let start = 0;
    counts.forEach(([n, label], k) => {
      const L = parts[k], p = pair(seen[k]), first = start, size = Math.min(K.figures(String(n), { w: full - (k ? 0 : 60) }), 760 / K.cap()), small = 170 / K.cap();
      start += n;
      const lit = (t) => first + Math.ceil(n * clamp((t + 0.08) / (L * 0.6)));
      cut(label, L, seen[k], `Hard cut: ${n} ${label}, and their cells on the page.`, [
        K.marks('cells', { x: 0, y: 0, w: W, h: H, colour: ink[k], length: L, fine: true, rate: one ? 10 : 15, tone: (u, v, t) => { const i = Math.min(C - 1, Math.floor(u * C)) * R + Math.min(R - 1, Math.floor(v * R)); return i >= first && i < lit(t) ? (one ? 0.3 : 0.5) + 0.2 * Math.sin(i * 1.7 + 2.5 * t) : 0; } }),
        K.rules('grid', { xs: Array.from({ length: C - 1 }, (_, i) => (i + 1) * cw), ys: Array.from({ length: R - 1 }, (_, i) => (i + 1) * ch), w: W, colour: p.ink, soft: 0.3 }),
        one && !k ? K.rect('under', { x: 0, y: H - 200, w: 1100, h: 200, colour: p.ground }) : [],
        // The first number counts; the two short shots after it cut straight to theirs.
        k ? K.count('number', n, { x: M, y: 60 + 760, size, colour: p.ink, empty: true }).map(({ enter, ...l }) => ({ ...l, at: 0, ...(one ? {} : { tracks: { y: path(50, [0, 0, 0.4, K.set.snap[0]]) } }) })) : K.count('number', n, { x: M, y: 60 + 760, size, colour: p.ink, at: 0.01, duration: 0.3, stagger: 0.05 }),
        K.type('label', label, { y: H - 70, size: small, colour: p.ink, at: 0.06 }),
        k ? index('E', 0) : index('E'),
      ]);
    });
    const L = parts[3], p = pair(open), size = K.figures(String(total), { w: 1180 }), text = ['entries,', 'one file', 'each.'], small = fit('entries,', { w: W - 1180 - 110 });
    cut('entries', L, open, 'Every entry at once: one cell, one file.', [
      K.marks('cells', { x: 0, y: 0, w: W, h: H, colour: K.theme === 'hockney' ? K.look.support : p.plate, length: L, fine: true, tone: (u, v, t) => { const i = Math.min(C - 1, Math.floor(u * C)) * R + Math.min(R - 1, Math.floor(v * R)); return (i < 94 ? 0.42 : i < 101 ? 0.95 : 0.7) * (0.82 + 0.18 * Math.sin(Math.floor(u * C) * 0.7 + Math.floor(v * R) * 0.9 - 6 * t)) * (one ? 0.55 : 1); } }),
      K.rules('grid', { xs: Array.from({ length: C - 1 }, (_, i) => (i + 1) * cw), ys: Array.from({ length: R - 1 }, (_, i) => (i + 1) * ch), w: W, colour: p.ink, soft: 0.3 }),
      K.rect('label', { x: 0, y: 2 * ch, w: W, h: 5 * ch, colour: p.ground }),
      K.count('number', total, { x: M, y: 7 * ch - 60, size: Math.min(size, (5 * ch - 120) / K.cap()), colour: p.ink, at: 0.01, duration: 0.3, stagger: 0.05 }),
      text.map((l, i) => K.type('text-' + i, l, { x: W - M - K.box('entries,').x1 * small + K.box('entries,').x0 * small, y: 7 * ch - 60 - (2 - i) * small * 0.98, size: small, colour: p.ink, at: 0.1 + i * 0.07 })),
      index('E', 0),
    ]);
  }

  // 3 · N: three columns of names; one of them opens to the measure
  {
    const L = 4.6, n = K.pick({ page: 'a', paper: 'd', hockney: 'd', bit: 'b' }), p = pair(n), row = 84, cw = W / 3, up = 2.3, o = pair(K.pick({ page: 'c', paper: 'b', hockney: 'a', bit: 'a' })), size = fit(picked, { w: full }), lists = [0, 1, 2].map((c) => Array.from({ length: 26 }, (_, i) => names[(c * 11 + i * 5) % names.length]));
    const oh = 320, oy = 270;
    cut('names', L, n, 'Three columns of names run past; one opens to the full measure.', [
      lists.map((list, c) => {
        const dir = c === 1 ? 1 : -1, from = dir < 0 ? 0 : -row * 12, to = from + dir * row * 11, html = list.map((t) => `<div style="height:${row}px;line-height:${row}px">${t}</div>`).join('');
        return K.rect('column-' + c, { x: c * cw + M, y: 8, w: cw - M, h: row * 26, colour: 'transparent', more: `font-family:var(--m-font-mono);font-size:${40 * K.look.mono.scale}px;letter-spacing:${K.look.mono.tracking}em;color:${p.note};white-space:pre`, html, tracks: { y: one ? path(from, ...Array.from({ length: 11 }, (_, i) => [from + dir * row * (i + 1), 0.2 + i * 0.4, 0.1, { steps: 1 }])) : path(from, [from + dir * row * 2.4, 0, up, 'quad.out'], [from + dir * row * 6, up, L - up, 'linear']) } });
      }),
      K.rules('columns', { xs: [cw, 2 * cw], w: W, colour: p.ink, soft: 0.4 }),
      one ? K.rect('open', { x: 0, y: oy, w: W, h: oh, colour: o.ground, at: up }) : K.rect('open', { x: 0, y: oy, w: W, h: oh, colour: o.ground, at: up, enter: { move: K.set.show[0], duration: 0.45, ease: 'quint.inOut' } }),
      K.word('picked', picked, { y: oy + oh / 2 + (K.cap() * size) / 2 - 10, size, colour: o.ink, ground: o.ground, at: up + 0.25, len: L, floor: 0.62, tone: (u, v, t) => (t < 0.6 ? 1 : 1.25 - 0.7 * smooth(1 - Math.abs(u - 0.8 * (t - 0.6) + 0.1) / 0.2)) }),
      foot('Every move has a name.', p.ink, p.ground),
      index('N'),
    ]);
  }

  // 4 · S: the same twelve tiles, printed again and again in other pairs
  {
    const L = 4.8, p = pair(open), C = 4, R = 3, tw = W / C, th = (H - band) / R, waves = [0, 0.85, 1.75, 2.65, 3.55], cycle = K.pick({ page: ['b', 'c', 'a', 'd'], paper: ['c', 'b', 'a', 'd'], hockney: ['a', 'b', 'c', 'd'], bit: ['b', 'a'] }), name = K.pick({ page: 'wipe-right', paper: 'wipe-up', hockney: 'wipe-down' });
    cut('ring', L, open, 'Twelve tiles; each wave prints the same tile in another style.', [
      waves.flatMap((t0, k) => tiles.map((t, i) => {
        const c = i % C, r = (i / C) | 0, q = pair(cycle[(k + c + r) % cycle.length]), at = k ? +(t0 + (K.pick({ page: c, paper: R - 1 - r, hockney: r, bit: (c + r) }) * 0.09 + K.pick({ page: r, paper: c, hockney: c, bit: 0 }) * 0.03)).toFixed(2) : 0, big = k % 2 === 0, word = /^[a-z0-9]/i.test(t);
        // A style sets the same word its own way: to the tile, or small in its corner.
        const size = big ? Math.min(word ? fit(t, { w: tw - 56 }) : 200, 168 / K.cap()) : 64 / K.cap();
        const text = word ? K.type(`tile-${k}-${i}`, t, { x: big ? c * tw + 26 : (c + 1) * tw - 26, align: big ? 'left' : 'right', y: big ? (r + 1) * th - 34 - (/[gy]/.test(t) ? 0.12 * size : 0) : r * th + 26 + 64, size, colour: q.ink, at: k ? at + (one ? 0 : 0.12) : 0, show: 'cut' })
          : [K.rect(`tile-${k}-${i}`, { x: big ? c * tw + 26 : (c + 1) * tw - 116, y: big ? (r + 1) * th - 200 : r * th + 20, w: big ? 180 : 90, h: big ? 170 : 85, colour: 'transparent', at: k ? at + (one ? 0 : 0.12) : 0, html: `<svg viewBox="0 0 100 94" style="display:block;width:100%;height:100%;fill:none;stroke:${q.ink};stroke-width:${K.pick({ page: 9, paper: 12, hockney: 14, bit: 16 })}"><path d="${t === '→' ? 'M4 47H90M56 12L91 47L56 82' : 'M84 30A38 38 0 1 0 88 56M88 8V34H62'}"/></svg>` })];
        return [K.rect(`ground-${k}-${i}`, { x: c * tw, y: r * th, w: tw + 1, h: th + 1, colour: q.ground, at, enter: k && !one ? { move: name, duration: 0.32, ease: 'quart.inOut' } : undefined }), ...text];
      })).flat(),
      foot('One move serves many styles.', p.ink, p.ground),
      index('S'),
    ]);
  }

  // 5 · T: four columns, each with more ink than the one before
  {
    const L = 3.8, n = K.pick({ page: 'a', paper: 'a', hockney: 'c', bit: 'a' }), p = pair(n), cw = W / 4, colour = K.pick({ page: pair('b').ground, paper: pair('b').ground, hockney: pair('a').ground, bit: p.ink }), caption = ['Entries earn', 'trust in four', 'steps.'], size = fit(caption[1], { w: 2 * cw - 10 }), head = 176, ladder = [0.34, 0.56, 0.78, 1];
    cut('status', L, n, 'Four columns rise; each holds more ink than the last.', [
      steps.map(([s, d], i) => {
        const h = Math.round((H - head + 20) * (0.3 + 0.2 * i)), at = 0.3 + i * 0.4, y = H - h, label = fit(steps[1][0], { w: cw - 48 }), clear = head + (d.includes('\n') ? 46 : 0); // a second line of the note moves the ink down
        return [
          K.marks('step-' + i, { x: i * cw + (one ? 10 : 0), y: y + clear, w: cw - (one ? 20 : 0), h: h - clear, colour, length: L - at, at, fine: true, tone: (u, v, t) => (1 - v < (one ? smooth(t / 0.5) : 2) ? Math.min(one ? 0.99 : 1, ladder[i] + (i < 3 ? 0.1 * Math.sin(5 * v + 2 * u - 2.6 * t + i) : 0)) : 0), ...(one ? {} : { enter: { move: 'wipe-up', duration: 0.5, ease: 'quint.inOut' } }) }),
          K.rules('top-' + i, { ys: [K.CH / 2], x: i * cw, y: y - K.CH / 2, w: cw, h: K.CH, colour: p.ink, soft: 1, at: at + 0.2 }),
          K.type('name-' + i, s, { x: i * cw + 20, y: y + 24 + K.cap() * label, size: label, colour: i === 3 ? p.hot : p.ink, at: at + 0.28 }),
          K.note('note-' + i, d, { x: i * cw + 20, y: y + 24 + K.cap() * label + 26 + (/p/.test(s) ? 4 : 0), size: 36, leading: 1.05, colour: p.ink, at: at + 0.4 }),
        ].flat();
      }),
      caption.map((l, i) => K.type('caption-' + i, l, { y: 50 + K.cap() * size + i * size * 0.98, size, colour: p.ink, at: 0.05 + i * 0.1 })),
      index('T'),
    ]);
  }

  // 6 · F: a sum in a ledger
  {
    const L = 4, n = K.pick({ page: 'c', paper: 'c', hockney: 'a', bit: 'b' }), p = pair(n), row = 152, size = 104 / K.cap(), at = [0.1, 0.45, 0.8], line = 3 * row + 50, big = fit('video', { w: full, h: H - line - 120 }), plusX = W * 0.34;
    cut('formula', L, n, 'The formula set as a sum: three entries, a double rule, and the total across the page.', [
      sum.map((t, i) => [
        i ? K.type('plus-' + i, '+', { x: plusX - 140, y: i * row + row - 22, size, colour: p.ink, at: at[i], show: one ? 'cut' : 'show' }) : [],
        K.type('term-' + i, t, { x: plusX, y: i * row + row - 22, size, colour: p.ink, at: at[i] }),
        K.note('of-' + i, ['one narrative,', 'one style,', 'your brand'][i], { x: W - M, align: 'right', y: i * row + row - 68, size: 44, colour: p.ink, at: at[i] + 0.15 }),
      ]),
      K.rules('ledger', { ys: [row, 2 * row], w: W, colour: p.ink, soft: 0.4 }),
      [0, 1].map((k) => (one ? K.rules('equals-' + k, { ys: [K.CH / 2], y: line - 34 + k * 26 - K.CH / 2, w: W, h: K.CH, colour: p.ink, at: 1.15 }) : K.rect('equals-' + k, { x: M, y: line - 36 + k * 24, w: full, h: 10, colour: p.ink, at: 1.1 + k * 0.08, enter: { move: 'wipe-right', duration: 0.4, ease: 'quint.inOut' } }))),
      K.word('video', 'video', { x: W / 2, align: 'center', y: H - 40, size: big, colour: p.ink, plate: p.plate, ground: p.ground, at: 1.35, show: 'cut', len: L, tone: (u, v, t) => (t < 0.3 ? 1 : 1.25 - 0.85 * smooth(1 - Math.abs(0.8 * u + 0.2 * v - 0.7 * (t - 0.3) + 0.1) / 0.28)) }),
      K.turn(L, open, 0.45, W),
      index('F'),
    ]);
  }
  return scenes;
});
