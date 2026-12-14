// Craft Reel in Print. The content is a list of moves, so no two shots share a grid: the
// frame is cut into as many equal parts as the shot has pieces. Three lines, seven letters,
// four words, three sheets, five shots, eight months, four shapes, one button, five echoes.
//
// In Hockney nothing is screened: type is solid, and one quiet gradient between two colours
// of the theme lies in one place per shot. It is the sheet where the shot is type, and the
// thing shown where the shot is bars or a shape. `light` holds them.
//
// Edit here: the words, the figures and each shot. How a theme prints is in kit.mjs.
import { cpSync, readFileSync } from 'node:fs';
import { pointsPath, shapePoints } from '../../../src/core/shapes.ts';
import { craft } from '../print/craft.mjs';
import { clamp, layer, path, print, px, smooth } from './kit.mjs';

const shots = [1560, 2352, 2016, 3720, 2832], months = [12, 18, 15, 24, 22, 31, 29, 42], names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'];
const makes = ['films', 'brands', 'products', 'it move'], shapes = ['circle', 'squircle', 'hexagon', 'square'];
// The approved two shots, as they are: three sheets, then the count. Bit takes them from Light,
// set in characters: tiles of light, a typed frame, columns of their own numbers, a retyped cut.
const ascii = process.env.THEME === 'bit', approved = ascii ? JSON.parse(readFileSync(new URL('../light/craft-bit.film.json', import.meta.url), 'utf8').replaceAll('"light/bit/', '"ink/craft-light/')).scenes : (await craft(process.env.THEME ?? 'page')).scenes;

// A film reads its pictures from its own folder.
if (ascii) cpSync(new URL('../light/light/bit/', import.meta.url), new URL('./ink/craft-light/', import.meta.url), { recursive: true });

/** The same press without a screen: no marks, and words and bars in flat ink. */
const solid = (K) => ({ ...K, marks: () => [], word: (id, text, o) => K.word(id, text, { ...o, tone: undefined }), bar: (id, o) => K.bar(id, { ...o, tone: undefined }) });

export default await print('craft', { title: 'Craft Reel', size: [1920, 1080], fps: 60, poster: 11.17 }, (P) => {
  const air = P.theme === 'hockney', K = air ? solid(P) : P, { W, H, M, pair, fit, stand, one } = K, scenes = [], l = K.look;
  // Two neighbours of the theme: a sky that pales towards the horizon, a wall that warms towards the floor, a pink
  // that pales towards it.
  const light = { sky: [l.raised, l.ground, l.ramp?.[1]], wall: [l.page, l.stucco, l.accent], dusk: [l.accent, l.accent, l.stucco, l.page] }, blend = (c, angle = 180) => `linear-gradient(${angle}deg,${c.join(',')})`;
  /** The shot's one gradient as its sheet. It is taller than the frame and sinks or rises slowly. */
  const lit = (colours, length, up) => (air ? [K.rect('light', { x: 0, y: -0.5 * H, w: W, h: 1.5 * H, colour: blend(colours), tracks: { y: path(up ? 0.5 * H : 0, [up ? 0 : 0.5 * H, 0, length, 'sine.inOut']) } })] : []);

  // 1 · three lines, three bands
  {
    const L = 2.2333, p = pair('d'), lines = ['Motion that', 'feels designed,', 'not generated.'], size = Math.min(...lines.map((l) => fit(l, { w: W - 2 * M }))), band = H / 3, foot = (i) => (i + 1) * band - 64, line = stand(lines[1], size, M, foot(1));
    scenes.push(K.scene('open', L, 'd', 'Three lines on three bands; the key word falls out of a crop into its line.', [
      lit(light.wall, L),
      K.word('designed', 'designed,', { x: line.right, align: 'right', y: foot(1), size, colour: p.hot, plate: p.plate, ground: p.ground, snapAt: 0.62, len: L, crop: { s: 3.4, x: -120, y: 520, dx: 90 }, show: 'show', tone: (u, v, t) => 0.86 + 0.34 * Math.sin(5 * u - 3.4 * t + 1.6 * v) }),
      K.type('line-1', lines[0], { y: foot(0), size, colour: p.ink, at: 0.72 }),
      K.type('line-2', 'feels', { y: foot(1), size, colour: p.ink, at: 0.82 }),
      K.type('line-3', lines[2], { y: foot(2), size, colour: p.ink, at: 0.92 }),
      K.rules('bands', { ys: [band, 2 * band], colour: p.ink }),
      K.note('eyebrow', 'Motion Library', { x: W - M, y: 24, align: 'right', colour: p.note, at: 0.8 }),
    ]));
  }

  // 2 · seven letters, seven columns of their own widths
  {
    const L = 2.2833, p = pair('b'), text = 'Kinetic', size = fit(text, { w: W - 2 * M }), foot = 760, n = text.length, step = K.pick({ page: 0.07, paper: 0.08, hockney: 0.09, bit: 0.1 });
    const edge = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? 0 : i === n ? W : stand(text, size, M, 0).pen + (K.box(text.slice(0, i) + '|').adv - K.box('|').adv) * size));
    const g = stand(text, size, M, foot), [ease, dur] = K.set.snap;
    scenes.push(K.scene('letters', L, 'b', 'Seven letters fall into seven columns as wide as themselves.', [
      lit(light.dusk, L, true),
      [...text].map((_, i) => K.type('letter-' + (i + 1), text, { size, y: foot, colour: p.ink, show: 'cut' }).map((l) => ({
        ...l, use: 'el/html', props: { html: [...text].map((c, j) => (j === i ? c : `<span style="visibility:hidden">${c}</span>`)).join('') },
        tracks: { y: path(i % 2 ? -H : H, [i % 2 ? -260 : 300, 0.04 + i * step, 0.3, one ? { steps: 3 } : 'cubic.out'], [0, 0.5 + i * step, dur, ease]) },
      }))),
      K.marks('wave', { x: g.left - 4, y: g.inkTop - 4, w: g.right - g.left + 8, h: g.inkFoot - g.inkTop + 8, colour: p.ground, holes: true, fine: true, at: 1.4, length: L - 1.4, tone: (u, v, t) => 1.2 - 0.75 * smooth(1 - Math.abs(u - (1.5 * t - 0.1)) / 0.22) }),
      K.rules('columns', { xs: edge.slice(1, -1), colour: p.ink, soft: 0.5 }),
      ['TYPE', 'IN', 'MOTION'].map((w, i) => K.note('sub-' + i, w, { x: edge[[0, 2, 4][i]] + (i ? 14 : M), y: H - 92, size: 60, colour: p.ink, at: 0.95 + i * 0.1 })),
    ]));
  }

  // 3 · one sentence, four sheets that open in turn
  {
    const L = 3.15, head = 216, shut = 96, open = H - head - 3 * shut, at = [0.1, 0.85, 1.6, 2.35];
    const pairs = ['b', 'c', 'a', 'c'].map(pair), p = pair('d'), lead = 'We make';
    const top = (i, k) => head + i * shut + (k >= 0 && i > k ? open - shut : 0), small = (shut - 34) / K.cap();
    const move = (i) => path(H + 10, ...K.slip(H + 10, top(i, 0), 0.1), ...[1, 2, 3].filter((k) => top(i, k) !== top(i, k - 1)).flatMap((k) => K.slip(top(i, k - 1), top(i, k), at[k])));
    scenes.push(K.scene('roller', L, 'd', 'One sentence; the four things it makes are sheets that open one at a time.', [
      K.type('lead', lead, { y: head - 42, size: 132 / K.cap(), colour: p.ink, show: 'rise', at: 0 }),
      makes.map((w, i) => {
        const size = Math.min(fit(w, { w: W - 2 * M }), (open - 70) / (K.base() - K.box(w).y0)), g = stand(w, size, M, 0), s0 = small / size, c = pairs[i], rise = K.base() - K.box(w).y0, lift = -rise * size;
        // The word hangs from the top of its sheet: closed it is a label, open it fills the sheet.
        return [
          K.rect('sheet-' + i, { x: 0, y: 0, w: W, h: H, colour: air && i === 2 ? blend([l.raised, l.ground, l.ramp[1], l.ramp[1]]) : c.ground, more: one && i % 2 ? `border-top:6px solid ${c.ink}` : '', tracks: { y: move(i) } }),
          K.type('make-' + i, w, { size, y: 0, colour: c.ink, show: 'cut', more: { 'transform-origin': `${(0.14 + K.box(w).x0) * size}px ${(0.3 + K.box(w).y0) * size}px` } }).map((l) => ({
            ...l, tracks: { y: move(i).map(([t, v, e]) => [t, v - lift + (one ? 22 : 18), e]), scale: path(i === 0 ? 1 : s0, ...(i ? K.slip(s0, 1, at[i]) : []), ...(i < 3 ? K.slip(1, s0, at[i + 1]) : [])) },
          })),
        ].flat();
      }),
    ]));
    const L2 = 4.7 - L, q = pair(K.pick({ page: 'c', paper: 'a', hockney: 'c', bit: 'b' })), a = 'Every frame drawn', b = 'from time alone.', s = Math.min(fit(a, { w: W - 2 * M }), fit(b, { w: W - 2 * M })), y1 = 500, y2 = 880, gb = stand(b, s, M, y2);
    const under = (id, word, before, t) => { const x0 = gb.pen + (K.box(before + '|').adv - K.box('|').adv) * s, w = K.box(word).x1 * s; return K.bar(id, { x: x0, y: y2 + 34, w, h: one ? 72 : 60, colour: q.hot, text: word, at: t, length: L2, dur: 0.4, fine: true, tone: one ? undefined : (u, v, tt) => 0.78 + 0.42 * Math.sin(6 * u - 5 * tt) }); };
    scenes.push(K.scene('alone', L2, K.pick({ page: 'c', paper: 'a', hockney: 'c', bit: 'b' }), 'Hard cut: the sentence the roller proves, with its two words inked under.', [
      lit([l.page, l.page, l.accent], L2),
      K.type('every', a, { y: y1, size: s, colour: q.ink, at: 0.02 }),
      K.type('from', b, { y: y2, size: s, colour: q.ink, at: 0.14 }),
      under('under-time', 'time', 'from ', 0.42), under('under-alone', 'alone', 'from time ', 0.56),
    ]));
  }

  // 4, 5 · the approved sheets and count; the halftone in the last word now moves
  if (ascii) scenes.push(...approved.map((s) => ({ ...s, layers: s.layers.filter((l) => l.id !== 'face') })));
  else {
    const [blocks, numbers] = structuredClone(approved), word = blocks.layers.find((l) => l.id === 'word-3'), [, fw, fh] = word.props.html.match(/0 0\/([\d.]+)px ([\d.]+)px/).map(Number), L = 3.0333;
    const top = blocks.layers.find((l) => l.id === 'sheet-3').props.html, ground = [...top.matchAll(/#[0-9A-Fa-f]{6}/g)].map((m) => m[0]).find((c, _, all) => (one ? true : c !== word.style.css.color || all.length === 1)), plain = { ...word, use: 'el/text', props: { text: 'Motion.' } };
    // The same screen as the still one, so nothing jumps when it starts to move.
    const tone = (u, v, t) => (one ? 0.62 : 0.6) + 0.9 * clamp(v - 0.1) - (0.5 + 0.22 * Math.sin(2.6 * t)) * u * (1 - v) + 0.12 - 0.2 * smooth(t) * smooth(1 - Math.abs(u - 0.9 * t) / 0.3) * (1 - v);
    const from = K.pick({ page: 1.75, paper: 1.85, hockney: 1.75, bit: 1.5 });
    // It starts at the sheet's own top edge, on the still screen's lattice.
    const unit = K.pick({ page: 8, paper: 12, hockney: 10, bit: 1 }), skip = Math.ceil((720 - word.place.y) / unit) * unit, tall = Math.round((H - 720) / unit) * unit;
    const live = K.marks('word-3-ink', { x: word.place.x, y: word.place.y + skip, w: fw, h: tall, colour: ground, holes: true, fine: true, at: from, length: L - from, tone: (u, v, t) => tone(u, (skip + v * tall) / fh, t) });
    blocks.layers = blocks.layers.filter((l) => l.id !== 'face').flatMap((l) => (l !== word ? [l.id === 'sheet-1' && air ? { ...l, props: { html: l.props.html.replace(`,${light.sky[1]};`, `,linear-gradient(90deg,${light.sky[2]},${light.sky[1]} 70%);`) } } : l] : K.theme !== 'page' ? [plain, ...live] : [{ ...word, exit: { move: 'fade', duration: 0.01, ease: 'linear', at: from } }, { ...plain, id: 'word-3-solid', at: from, enter: { move: 'fade', duration: 0.01, ease: 'linear' }, tracks: undefined }, ...live]));
    numbers.length = 2.4167;
    numbers.layers = numbers.layers.filter((l) => l.id !== 'face').flatMap((l) => {
      const i = one && /^bar-/.test(l.id) ? +l.id.slice(4) - 1 : -1;
      // The longest bar is the halftone; its ink moves now.
      if (l.id === 'bar-4' && !one) return K.bar('bar-4', { x: l.place.x, y: l.place.y, w: +l.props.html.match(/width:(\d+)px/)[1], h: 96 - K.set.rule, colour: K.pick({ page: pair('c').ink, paper: pair('a').hot, hockney: blend([K.look.ramp[4], K.look.page], 90) }), at: l.at, length: numbers.length, dur: 0.7, tone: (u, v, t) => 1.14 - 0.7 * u + 0.16 * Math.sin(5 * u - 3 * t) });
      if (i < 0) return [l];
      const w = +l.props.html.match(/width:(\d+)px/)[1];
      return K.bar(l.id, { x: 340, y: l.place.y + 6, w: w - 4, h: 72, colour: pair('b').ink, text: String(shots[i]), flip: i === 3, at: l.at, length: numbers.length, dur: 0.4 });
    });
    scenes.push(blocks, numbers);
  }

  // 6 · eight months, eight columns
  {
    const L = 2.2, p = pair('a'), cw = W / 8, top = (v) => (v / 42) * (H - 190), foot = H - 92;
    scenes.push(K.scene('line', L, 'a', 'Eight columns rise one after another; their tops are the line.', [
      K.rules('columns', { xs: months.slice(1).map((_, i) => (i + 1) * cw), colour: p.ink }),
      months.map((v, i) => {
        const last = i === 7, h = Math.round(top(v)), x = i * cw + (one ? 10 : 0), at = 0.06 + i * 0.13;
        return [
          K.bar('month-' + i, { x, y: foot - h, w: one ? cw - 20 : cw, h, colour: last ? p.hot : air ? `${blend([l.support, light.sky[2], l.ground])} 0 ${h - foot}px/100% ${foot}px` : p.plate, text: String(v), flip: last, grow: 'up', at, dur: 0.5, length: L, tone: last || one ? undefined : (u, vv, t) => 1.04 - 0.62 * vv - 0.18 * Math.sin(3 * vv + 3 * t + i) }),
          ...(one ? [] : [K.rect('top-' + i, { x, y: foot - h, w: cw, h: 14, colour: last ? p.hot : p.ink, at: at + 0.38, enter: { move: 'wipe-right', duration: 0.2, ease: 'cubic.inOut' } })]),
          K.note('value-' + i, String(v) + (last ? 'k' : ''), { x: x + (one ? 0 : 14), y: foot - h - 62, size: 52, colour: p.ink, at: at + 0.4 }),
        ].flat();
      }),
      K.rect('foot', { x: 0, y: foot, w: W, h: H - foot, colour: p.ground, more: `border-top:${K.set.rule}px solid ${p.ink}` }),
      names.map((m, i) => K.note('name-' + i, m, { x: i * cw + 14, y: foot + 24, size: 44, colour: p.ink })),
    ]));
    const L2 = 3.3 - L, q = pair('b'), size = fit('42k', { w: W - 2 * M, h: H - 250 });
    scenes.push(K.scene('peak', L2, 'b', 'Hard cut: August as wide as the sheet.', [
      lit(light.dusk, L2, true),
      K.word('forty', '42k', { y: H - M - 6, size, colour: q.ink, ground: q.ground, len: L2, show: 'cut', tone: (u, v, t) => 1.25 - 0.75 * u * (1 - v) - 0.2 * Math.sin(4 * u - 5 * t) }),
      K.note('when', 'Jan 12k', { y: 28, size: 56, colour: q.ink }), K.note('until', 'Aug 42k', { x: W - M, align: 'right', y: 28, size: 56, colour: q.ink }),
    ]));
  }

  // 7 · four shapes, four columns; a shape is replaced one column at a time
  {
    const L = 4.6, cw = W / 4, R = 500, at = [0, 1.1, 2.25, 3.4], lag = K.pick({ page: 0.09, paper: 0.1, hockney: 0.11, bit: 0.1 }), pairs = [pair('d'), pair('b'), pair('c'), pair('a')];
    const order = K.pick({ page: [0, 1, 2, 3], paper: [3, 2, 1, 0], hockney: [1, 2, 0, 3], bit: [0, 1, 2, 3] }), wipe = K.pick({ page: 'wipe-right', paper: 'wipe-up', hockney: 'wipe-down' });
    const outline = shapes.map((s) => pointsPath(shapePoints(s, 160, 3), W / 2, H / 2, s === 'square' ? cw : R)), due = (k, c) => at[k] + order[c] * lag, shade = air ? [light.sky, [l.accent, l.page], [l.ground, l.ramp[1], l.support], [l.page, l.stucco, l.accent]] : [];
    scenes.push(K.scene('shapes', L, 'd', 'One shape as tall as the sheet, replaced column by column by the next.', [
      shapes.map((s, k) => {
        const c = pairs[k], end = k < 3 ? at[k + 1] : L, from = due(k, 3) + 0.45;
        const slice = (col) => K.rect(`${s}-${col}`, {
          x: col * cw, y: 0, w: cw, h: H, colour: c.ground, at: k ? due(k, col) : 0, html: `<svg width="${cw}" height="${H}" viewBox="${col * cw} 0 ${cw} ${H}" style="position:absolute;inset:0;display:block"><path d="${outline[k]}" style="fill:${k % 2 ? c.ink : c.hot}"/></svg>`,
          enter: k ? (one ? { move: 'fade', duration: 0.01, ease: 'linear' } : { move: wipe, duration: 0.42, ease: 'quart.inOut' }) : undefined,
        });
        // Ink runs through the shape once it is whole, and stops before the next one comes.
        const swing = (u, v, t) => 1.5 - 1.15 * smooth(1 - Math.abs((k % 2 ? v : u) * 0.8 + (k % 2 ? u : v) * 0.2 - (t / (end - from)) * 1.5 + 0.25) / 0.26);
        return [[0, 1, 2, 3].map(slice), K.marks('ink-' + s, { x: W / 2 - R - 40, y: 0, w: 2 * R + 80, h: H, colour: c.ground, holes: true, fine: K.theme === 'hockney' ? false : true, at: from, length: end - from, tone: swing }),
          // In Hockney the shape is flat while it changes; once it is whole it takes the light, and the next one covers it. Black takes no light:
          // behind the squircle it is the sheet that pales.
          air ? layer('light-' + s, 'el/html', { props: { html: `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block"><defs><linearGradient id="lit-${s}" x1="0" y1="0" x2="0" y2="1">${shade[k].map((col, i, all) => `<stop offset="${i / (all.length - 1)}" stop-color="${col}"/>`).join('')}</linearGradient></defs>${s === 'squircle' ? `<rect width="${W}" height="${H}" style="fill:url(#lit-${s})"/><path d="${outline[k]}" style="fill:${c.ink}"/>` : `<path d="${outline[k]}" style="fill:url(#lit-${s})"/>`}</svg>` }, place: px(0, 0), at: k ? from - 0.03 : 0, ...(k ? { enter: { move: 'fade', duration: 0.35, ease: 'sine.inOut' } } : {}) }) : []].flat();
      }),
      K.rules('columns', { xs: [cw, 2 * cw, 3 * cw], colour: pairs[0].ink, soft: 0.35 }),
    ]));
  }

  // 8 · one button, as big as the sheet
  {
    const L = 1.6, p = pair('a'), b = pair(K.pick({ page: 'c', paper: 'c', hockney: 'b', bit: 'b' })), bx = { x: 132, y: 168, w: W - 264, h: H - 336 }, off = 56, hit = 1.2, size = fit('Publish', { w: bx.w - 150, h: 340 });
    const down = { x: path(-off, [0, hit, one ? 0.05 : 0.09, one ? { steps: 1 } : 'cubic.in']), y: path(-off, [0, hit, one ? 0.05 : 0.09, one ? { steps: 1 } : 'cubic.in']) };
    const arrow = `<svg width="150" height="210" viewBox="0 0 50 70" style="display:block"><path d="M2 2 L2 54 L15 42 L24 63 L34 59 L25 38 L44 38 Z" style="fill:${p.ink};stroke:${p.ground};stroke-width:3"/></svg>`;
    const goes = { x: path(W * 0.36, [0, 0.15, 0.85, one ? { steps: 6 } : 'cubic.inOut'], [-10, hit - 0.1, 0.1, one ? { steps: 1 } : 'cubic.in']), y: path(H * 0.5, [0, 0.15, 0.85, one ? { steps: 6 } : 'cubic.inOut'], [-10, hit - 0.1, 0.1, one ? { steps: 1 } : 'cubic.in']) };
    scenes.push(K.scene('ui', L, 'a', 'The button is the sheet; a press puts it in register with its plate.', [
      lit(light.sky, L),
      one ? K.marks('plate', { ...bx, x: bx.x, y: bx.y, colour: p.ink, length: L, text: 'publish', roll: 5, tone: () => 1 }) : K.rect('plate', { ...bx, colour: p.plate === b.ground ? K.look.support : p.plate }),
      K.rect('button', { ...bx, colour: b.ground, enter: one ? undefined : { move: K.set.show[0], duration: 0.4, ease: 'quint.inOut' }, tracks: down, more: one ? `border:6px solid ${p.ground}` : '' }),
      K.type('label', 'Publish', { x: W / 2, align: 'center', y: H / 2 + (K.cap() * size) / 2, size, colour: b.ink, at: 0.28 }).map((l) => ({ ...l, tracks: Object.fromEntries(Object.entries(down).map(([k, keys]) => [k, keys.map(([t, v, e]) => [Math.max(0, +(t - l.at).toFixed(4)), v, e]).filter(([t], i, all) => i === 0 || t > all[i - 1][0] || t > 0)])) })),
      layer('cursor', 'el/html', { props: { html: arrow }, place: px(1240, 690), tracks: goes }),
      layer('who', 'el/html', { props: { html: `<div style="background:${p.ink};color:${p.ground};padding:10px 18px;font:500 48px/1.1 var(--m-font-mono)">Ana</div>` }, place: px(1390, 850), tracks: goes }),
    ]));
    const L2 = 2.8 - L, t1 = 'Shipped to', t2 = 'everyone', s1 = fit(t1, { w: W - 2 * M }), s2 = fit(t2, { w: W - 2 * M }), s = Math.min(s1, s2, 460);
    scenes.push(K.scene('shipped', L2, K.pick({ page: 'c', paper: 'c', hockney: 'b', bit: 'b' }), 'The pressed button fills the frame: shipped.', [
      lit(light.dusk, L2, true),
      K.word('shipped', t1, { y: 470, size: s, colour: b.ink, ground: b.ground, show: 'cut', len: L2 }),
      K.word('everyone', t2, { y: 930, size: s2 > s * 1.35 ? s * 1.25 : s2, colour: b.ink, ground: b.ground, at: 0.12, len: L2, tone: (u, v, t) => 1.28 - 0.9 * smooth(1 - Math.abs(u - 1.25 * t + 0.1) / 0.3) }),
    ]));
  }

  // 9 · five echoes: each print covers the foot of the one before
  {
    const L = 1.7333, size = fit('Again', { w: W - 2 * M }), step = 128, rowsIn = K.pick({ bit: ['b', 'a', 'b', 'a', 'b'], page: ['d', 'a', 'b', 'd', 'c'], paper: ['a', 'c', 'd', 'b', 'c'], hockney: ['a', 'd', 'a', 'c', 'b'] });
    scenes.push(K.scene('echo', L, rowsIn[0], 'The same word five times; each print covers the foot of the one before.', [
      rowsIn.map((n, i) => {
        const c = pair(n), y = i * step, at = i ? 0.1 + i * K.pick({ page: 0.13, paper: 0.14, hockney: 0.14, bit: 0.1333 }) : 0, [dx, dy] = K.set.from, dur = one ? 0.05 : 0.4, live = i === 4;
        // Stamped: each print is there at once; only the last lands a little out of place and settles.
        const off = one || !live ? 0 : 60, run = (o) => ({ x: path(dx * off, [0, 0, 0.4, K.set.snap[0]]), y: path(dy * off, [0, 0, 0.4, K.set.snap[0]]), ...o });
        return [
          K.rect('sheet-' + i, { x: 0, y, w: W, h: H, colour: air && live ? blend([l.stucco, l.accent, l.accent]) : c.ground, at, tracks: i ? run() : undefined, more: one && i ? `border-top:6px solid ${pair(rowsIn[i]).ground === pair('a').ground ? pair('a').ink : pair('b').ink}` : '' }),
          K.type('again-' + i, 'Again', { size, y: y + 34 + K.cap() * size, colour: c.ink, show: 'cut', at, tracks: i ? run() : undefined }).map(({ enter, ...l }) => l), // with its sheet, in one frame
          live ? (() => { const g = stand('Again', size, M, y + 34 + K.cap() * size), t0 = at + dur + 0.02; return K.marks('again-ink', { x: g.left - 4, y: g.inkTop - 4, w: g.right - g.left + 8, h: g.inkFoot - g.inkTop + 8, colour: c.ground, holes: true, fine: true, at: t0, length: L - t0, tone: (u, v, t) => 1.3 - 0.85 * smooth(1 - Math.abs(v - 1.7 * t + 0.1) / 0.3) }); })() : [],
        ].flat();
      }),
    ]));
  }

  // 10 · the name, to the measure
  {
    // Bit's two shots from Light are half a second longer, and the end card gives it up.
    const L = 4.1333 - (ascii ? 0.5 : 0), p = pair('d'), name = 'bydiorama', size = fit(name, { w: W - 2 * M }), tag = 'Motion, by design.', small = fit(tag, { w: W - 2 * M }), foot = 560, tagFoot = H - 96;
    scenes.push(K.scene('end', L, 'd', 'The name falls from a crop to the full measure; the line under it takes the same width.', [
      lit(light.wall, L),
      K.word('name', name, { y: foot, size, colour: p.ink, plate: p.plate, ground: p.ground, snapAt: 0.85, len: L, crop: { s: 3.1, x: -300, y: 330, dx: -220 }, tone: (u, v, t) => 0.98 + 0.5 * smooth(t / 0.4) * Math.sin(4.6 * u - 2.2 * t + 2 * v) - 0.1 }),
      K.rules('middle', { ys: [H - 96 - K.cap() * small - 70], colour: p.ink, soft: 0.6, at: 1.05 }),
      K.type('tag', tag, { y: tagFoot, size: small, colour: p.hot, at: 1.2, rate: 0.04 }),
    ]));
  }
  return scenes;
});
