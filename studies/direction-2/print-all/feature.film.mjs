// Feature Announcement in Print. The content is a calendar, so the sheet is ruled as one and
// the only thing that moves is an entry. Seven columns by five weeks for the news, five hours
// by three teams for the search, five by five for the tools; the block is the same throughout.
//
// Edit here: the copy, the entries and the hours. How a theme prints is in kit.mjs.
import { path, print, smooth } from './kit.mjs';

const COLS = 7, ROWS = 5, copy = { tag: 'New this week', lead: 'Meet the new shared', word: 'calendar', line: 'One schedule for every team.', count: 12, unit: ['teams,', 'one schedule'], ask: 'Find a free hour next week', day: 'Tue', hour: '11–12', claim: 'Works with the tools you already use', name: 'CALENDAR' };
/** Each entry's week, and the side its cell fills from: -1 left, 1 right. */
const entries = [[1, -1], [3, -1], [2, -1], [1, 1], [3, 1], [2, 1], [1, 1]];
/** Who is busy: five hours, three teams. The third hour is free for all of them. */
const hours = ['09', '10', '11', '12', '13'], busy = [[1, 1, 0], [1, 0, 1], [0, 0, 0], [0, 1, 1], [1, 1, 0]], free = 2;
const tools = ['Mail', 'Chat', 'Docs', 'Tasks', 'Video calls', 'Notes', 'Time off', 'Rooms', 'Shifts', 'Travel', 'Deadlines', 'Reviews', 'Stand-ups', 'Launches', 'Holidays', 'On-call', 'Workshops', 'Interviews', 'Releases', 'Planning'], pick = tools.indexOf('Rooms');

export default await print('feature', { title: 'Feature Announcement', size: [1920, 1080], fps: 60, poster: 2.6 }, (K) => {
  const { W, H, M, pair, fit, stand, one } = K, cw = W / COLS, ch = H / ROWS, scenes = [];
  const sheetOf = K.pick({ page: 'd', paper: 'a', hockney: 'c', bit: 'a' }), block = pair('b'), p = pair(sheetOf), held = K.theme === 'hockney' ? K.look.support : p.plate, [ease] = K.set.slide;
  const xs = (n) => Array.from({ length: n - 1 }, (_, i) => ((i + 1) * W) / n), cols = xs(COLS), weeks = [1, 2, 3, 4].map((i) => i * ch), wipe = (side) => (one ? { move: 'fade', duration: 0.01, ease: 'linear' } : { move: side < 0 ? 'wipe-right' : 'wipe-left', duration: 0.3, ease: 'snap.out' });

  // 1 · the month: the word snaps to the measure and seven entries run into one week.
  // This shot and the next are the approved study (../print/feature.film.mjs), in every theme.
  {
    const L = 3, SNAP = 0.75, GATHER = 1.5, size = fit(copy.word, { w: W - 2 * M }), rest = K.box(copy.line.slice(0, -1)), mid = Math.min(fit(copy.line, { w: W - 2 * M }), Math.floor((W - 2 * M) / (rest.x1 - rest.x0 + 0.2)));
    scenes.push(K.scene('headline', L, sheetOf, 'A ruled month; the key word snaps to the measure and seven entries run into one week.', [
      entries.map(([row, side], i) => {
        const t0 = +(0.1 + 0.07 * i).toFixed(2), tracks = { y: path((row - 4) * ch, [0, GATHER + 0.05 * i - t0, one ? 0.2667 : 0.45, one ? ease : 'quint.inOut']) };
        return one ? K.marks('entry-' + i, { x: i * cw + 6, y: 4 * ch + 2, w: cw - 12, h: ch - 4, colour: block.ground, text: String(7 * (row - 1) + i + 1), length: L - t0, at: t0, tone: () => 1, tracks }) : K.rect('entry-' + i, { x: i * cw, y: 4 * ch, w: cw + 1, h: ch, colour: block.ground, at: t0, enter: wipe(side), tracks });
      }),
      one ? K.rect('week', { x: 0, y: 4 * ch, w: W, h: ch, colour: block.ground, at: GATHER + 0.6, enter: wipe(1) }) : [],
      K.rules('month', { xs: cols, ys: one ? weeks.map((y) => y - ch) : weeks, ...(one ? { y: ch, h: 3 * ch } : {}), colour: p.ink, soft: 0.26, thick: K.pick({ page: 2, paper: 2, hockney: 2, bit: 6 }) }),
      K.rect('days', { x: 0, y: 0, w: W, h: H, colour: 'transparent', at: SNAP + 0.1, enter: one ? wipe(1) : { move: 'wipe-down', duration: 0.5, ease: 'expressive.out' }, html: Array.from({ length: 2 * COLS }, (_, d) => K.tag(String(d + 1), { x: (d % COLS) * cw + 16, y: (1 + ((d / COLS) | 0)) * ch + 12, size: 32, colour: p.ink })).join('') }),
      K.word('calendar', copy.word, { y: 4 * ch, size, colour: p.hot, plate: p.plate, ground: p.ground, snapAt: SNAP, crop: { s: 2.45, x: -90, y: 0, dx: 60 }, show: 'cut' }),
      K.type('lead', copy.lead, { y: ch - 14, size: mid, colour: p.ink, at: SNAP + 0.1, show: 'rise' }),
      K.note('tag', copy.tag, { x: W - M, align: 'right', y: 32, size: 44, colour: p.ink, at: SNAP + 0.3 }),
      K.type('line', copy.line, { y: 4.5 * ch + (K.theme === 'page' ? (K.base() - 0.56) : K.cap() / 2) * mid, size: mid, colour: block.ink, at: GATHER + (one ? 0.62 : 0.35), rate: 0.02 }),
    ]));
  }

  // 2 · hard cut: twelve, cropped by the sheet, and one cell for each
  {
    const L = 1.5, n = K.pick({ page: 'c', paper: 'c', hockney: 'a', bit: 'b' }), q = pair(n), cell = pair(one ? 'a' : 'b'), right = 4 * cw - 23, size = Math.min(K.figures('12', { w: right - M }), 795 / K.cap()), small = Math.min(104, fit(copy.unit[1], { w: 3 * cw - 44 }));
    scenes.push(K.scene('stat', L, n, 'Hard cut: the count, cropped by the sheet, with one cell per team.', [
      Array.from({ length: copy.count }, (_, i) => K.rect('team-' + (i + 1), {
        x: (4 + (i % 3)) * cw, y: ((i / 3) | 0) * ch, w: cw + 1, h: ch + 1, colour: cell.ground, at: +(0.12 + 0.045 * i).toFixed(3), enter: wipe(-1), html: K.tag(String(i + 1), { x: 16, y: 14, size: 44, colour: cell.ink }),
      })),
      K.rules('grid', { xs: one ? cols.slice(0, 4) : cols, ys: weeks, colour: q.ink, soft: 0.34, thick: K.pick({ page: 2, paper: 2, hockney: 2, bit: 6 }) }),
      one ? K.rules('cells', { xs: cols.slice(4).map((x) => x - 4 * cw), ys: weeks.slice(0, 3), x: 4 * cw, w: 3 * cw, h: 4 * ch, colour: cell.ink, at: 0.66 }) : [],
      K.count('number', copy.count, { x: right + 8 - size * K.figureWidth('12'), y: H + Math.round(size * 0.0855), size, colour: q.ink, at: 0.05, duration: 0.5, stagger: 0.12, group: false }),
      copy.unit.map((u, i) => K.type('unit-' + i, u, { x: 4 * cw + 24, y: H - 130 + i * 98, size: small, colour: q.ink, at: 0.35, show: 'rise' })),
    ]));
  }

  // 3 · the day: the search is typed over it, and the free hour is the column left empty
  {
    const L = 2.4, n = sheetOf, hw = W / 5, top = 336, rh = (H - top) / 3, size = fit(copy.ask, { w: W - 2 * M }), g = stand(copy.ask, size, M, 0), each = 1.15 / copy.ask.length;
    const caret = [...copy.ask].map((_, i) => (K.box(copy.ask.slice(0, i + 1) + '|').adv - K.box('|').adv) * size);
    scenes.push(K.scene('prompt', L, n, 'The request is typed over five hours and three teams; one hour is free for everyone.', [
      busy.flatMap((teams, h) => teams.map((on, r) => (on ? K.bar(`busy-${h}-${r}`, { x: h * hw + (one ? 10 : 0), y: top + r * rh, w: hw - (one ? 20 : 0), h: rh, colour: held, text: hours[h], at: +(0.1 + h * 0.08 + r * 0.05).toFixed(2), length: L, dur: 0.4, fine: true, ease: 'snap.out', tone: one ? undefined : (u, v, t) => 1.06 - 0.5 * v - 0.2 * Math.sin(3.4 * t + 2 * u + h + r) }) : []))),
      K.rules('day', { xs: xs(5), ys: [0, rh, 2 * rh], y: top, h: H - top, colour: p.ink, soft: 0.3 }),
      hours.map((h, i) => K.note('hour-' + i, h, { x: i * hw + 16, y: top - 62, size: 48, colour: p.ink })),
      K.type('ask', copy.ask, { y: 190, size, colour: p.ink, at: 0.25, show: 'typed', rate: each }),
      // The caret stands after the letter that was typed last.
      K.rect('caret', { x: g.pen, y: 190 - K.cap() * size, w: 10, h: K.cap() * size, colour: p.hot, tracks: { x: [[0, 0, 'linear'], ...caret.flatMap((x, i) => { const step = Math.max(1, Math.ceil(copy.ask.length / 16)); if (i % step !== step - 1 && i !== caret.length - 1) return []; const t = 0.25 + (i - (i % step)) * each; return [[+(t - 0.001).toFixed(4), i < step ? 0 : caret[i - (i % step) - 1] + 8, 'linear'], [+t.toFixed(4), x + 8, 'linear']]; })] } }),
      K.sheet('entry', { x: free * hw, y: top, w: hw, h: H - top, colour: block.ground, at: 1.62, from: [0, -1], dist: [W, H - 2] }).map((l) => (one ? l : { ...l, tracks: undefined, enter: { move: 'wipe-down', duration: 0.45, ease: 'snap.out' } })),
      K.type('entry-hour', copy.hour, { x: free * hw + 20, y: H - 32, w: hw - 40, colour: block.ink, at: 1.95 }),
    ]));
    // Hard cut: the hour, as wide as the sheet
    const L2 = 3.75 - L, s = Math.min(fit(copy.hour, { w: W - 2 * M }), 620 / K.cap()), s2 = 250 / K.cap();
    scenes.push(K.scene('hour', L2, 'b', 'Hard cut: the hour, as wide as the sheet.', [
      K.type('tue', copy.day, { y: 60 + 250, size: s2, colour: block.ink, show: 'cut' }),
      K.word('eleven', copy.hour, { y: H - 56, size: s, colour: block.ink, ground: block.ground, show: 'cut', len: L2, tone: (u, v, t) => 1.3 - 0.85 * smooth(1 - Math.abs(u * 0.8 + v * 0.2 - 1.15 * t + 0.1) / 0.3) }),
      K.turn(L2, sheetOf, 0.4),
    ]));
  }

  // 4 · the tools: one to a cell; the entry visits them and stays at Rooms
  {
    const L = 3.6, n = sheetOf, tw = W / 5, th = H / 5, size = fit(copy.claim, { w: W - 2 * M }), at = (i) => [(i % 5) * tw, (1 + ((i / 5) | 0)) * th], label = Math.min(62 / K.cap(), ...tools.map((t) => fit(t, { w: tw - 44 }))), stops = [...tools.map((_, i) => i), ...Array.from({ length: pick + 1 }, (_, i) => i)], t0 = 0.5, beat = 0.06, stop = t0 + stops.length * beat;
    const keys = (axis) => [[0, at(0)[axis], 'linear'], ...stops.slice(1).flatMap((s, i) => { const t = (i + 1) * beat; return [[+(t - 0.001).toFixed(4), at(stops[i])[axis], 'linear'], [+t.toFixed(4), at(s)[axis], 'linear']]; })];
    const [px0, py0] = at(pick), bw = 3 * tw, bh = 3 * th, big = fit('Rooms', { w: bw - 70 });
    scenes.push(K.scene('breadth', L, n, 'Twenty tools, one to a cell; the entry visits each and stays at Rooms.', [
      K.type('claim', copy.claim, { y: th / 2 + (K.cap() * size) / 2, size, colour: p.ink, at: 0.02 }),
      tools.map((t, i) => K.type('tool-' + i, t, { x: at(i)[0] + 20, y: at(i)[1] + th - 30, size: label, w: tw, colour: p.ink, at: +(0.06 + (i % 5) * 0.05 + ((i / 5) | 0) * 0.07).toFixed(2), show: one ? 'cut' : 'show' })),
      K.rect('entry', { x: 0, y: 0, w: tw, h: th, colour: block.ground, at: t0, tracks: { x: keys(0), y: keys(1) } }),
      K.type('entry-label', 'Rooms', { x: px0 + 20, y: py0 + th - 30, size: label, w: tw, colour: block.ink, at: stop, show: 'cut' }),
      K.rules('cells', { xs: xs(5), ys: weeks.map((y) => y - ch), y: ch, h: H - ch, colour: p.ink, soft: 0.26 }),
      // The cell it stays in opens to nine.
      one ? K.rect('room', { x: px0, y: py0, w: bw, h: bh, colour: block.ground, at: stop + 0.25 }) : K.rect('room', { x: px0, y: py0, w: bw, h: bh, colour: block.ground, at: stop + 0.2, enter: { move: 'wipe', duration: 0.45, ease: 'quint.inOut', angle: 90 } }),
      K.word('rooms', 'Rooms', { x: px0 + 34, y: py0 + bh - 170, size: big, colour: block.ink, ground: block.ground, at: stop + (one ? 0.3 : 0.45), len: L, tone: (u, v, t) => 1.25 - 0.75 * smooth(1 - Math.abs(u - 1.1 * t + 0.2) / 0.3) }),
      K.turn(L, K.pick({ page: 'c', paper: 'b', hockney: 'd', bit: 'b' }), 0.4),
    ]));
  }

  // 5 · the name on the same month, with the week it began in
  {
    const L = 2.25, n = K.pick({ page: 'c', paper: 'b', hockney: 'd', bit: 'b' }), q = pair(n), size = fit(copy.name, { w: W - 2 * M }), bar = K.pick({ page: pair('b').ground, paper: pair('c').ground, hockney: pair('a').ground, bit: q.ink });
    scenes.push(K.scene('end', L, n, 'The name on the same month, over its full week.', [
      K.word('name', copy.name, { y: 3 * ch - 20, size, colour: q.ink, plate: q.plate, ground: q.ground, snapAt: 0.45, len: L, crop: { s: 2.7, x: -200, y: 300, dx: -120 }, show: 'cut' }),
      Array.from({ length: COLS }, (_, i) => K.bar('entry-' + i, { x: i * cw + (one ? 6 : 0), y: 4 * ch + (one ? 2 : 0), w: cw - (one ? 12 : 0), h: ch - (one ? 4 : 0), colour: bar, text: String(i + 1), at: +(0.5 + i * 0.05).toFixed(2), length: L, dur: 0.3, fine: true, ease: 'snap.out', tone: one ? undefined : (u, v, t) => 1.35 - 0.95 * smooth(1 - Math.abs((i + u) / 7 - 0.75 * (t + i * 0.05) + 0.25) / 0.2) })),
      K.rules('month', { xs: cols, ys: weeks, colour: q.ink, soft: 0.3 }),
    ]));
  }
  return scenes;
});
