/**
 * The page's sequences. Each one plays its stage up to the frame the page rests on, with the
 * library's own curves and numbers. This module loads when the visitor gets close to Films.
 */
import { progress, resolveEase } from '../../../../src/core/ease.ts';
import { slantWipe } from '../../../../src/primitives/transition/slant-wipe.ts';
import { rowLag, rowLayout, stripWipe } from '../../../../src/primitives/transition/strip-wipe.ts';
import { clickAt, cursorClick } from '../../../../src/primitives/ui/cursor-click.ts';
import { media, motionStyles } from './content';
import { loadFilm, mountFilm, type Mounted } from './film';
import { films, type Rail, type Stagehand } from './films';
import { reduced } from './motion';
import { createPlayer, type StageSequence } from './player';
import { clamp } from './position';
import type { createThemeSweep } from './sweep';
import { createTiles, levelAt, TOP_LEVEL, type Tiles } from './tiles';
import { tickOf, tickX, type Tune } from './tune';

const snap = resolveEase('snap.out');
const glide = resolveEase('cubic.inOut');
const travel = resolveEase('sine.inOut');
const grow = resolveEase('quint.out');
const even = resolveEase('linear');
const mix = (from: number, to: number, k: number) => from + (to - from) * k;
/** The library's moves read their curves from the film they are in. Here that is the page. */
const context = { ease: resolveEase } as unknown as Parameters<typeof slantWipe.apply>[4];

const all = (root: ParentNode, selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
/** Brings an element in by `k`, rising a few px. At 1 it is back to its own styles. */
function bring(element: HTMLElement, k: number, rise = 6) {
  element.style.opacity = k >= 1 ? '' : k.toFixed(3);
  element.style.transform = k >= 1 || !rise ? '' : `translateY(${((1 - k) * rise).toFixed(2)}px)`;
}

/** What has not had its turn yet waits at this strength, so a stage is never an empty panel. */
const DIM = 0.35;
const wake = (element: HTMLElement, k: number) => bring(element, mix(DIM, 1, k), 0);
/** The tiles load as their stage comes near, and the sequence waits for them. */
const drawn = (...tiles: Tiles[]) => ({
  prepare: () => Promise.all(tiles.map(each => each.load())).then(() => {}),
  ready: () => tiles.every(({ still }) => still !== null),
});

/* Workflow: three windows, left to right. Stacked on a phone, each plays as it arrives. */
interface Window { length: number; name: string; stage: HTMLElement; tiles: Tiles; seek(time: number): void }

function workflowWindows(root: HTMLElement): Window[] {
  const wells = ['brief', 'review', 'export'].map(kind => root.querySelector<HTMLElement>(`[data-workflow-well=${kind}]`)!);
  const [brief, review, output] = wells;
  const ground = getComputedStyle(document.documentElement).backgroundColor;
  const grounds = ['brief', 'review', 'export'].map((name, i) => createTiles(wells[i], media(name + '.png'), ground));
  const drawnAt = [NaN, NaN, NaN];
  /** A window's ground waits at the dim steps of its own colour and comes up as its turn starts. */
  const light = (well: number, time: number) => {
    const k = progress(time, 0, 0.4, snap);
    if (k === drawnAt[well]) return;
    drawnAt[well] = k;
    if (k >= 1) grounds[well].hide();
    else grounds[well].draw((_, __, level) => level * mix(0.5, 1, k), mix(0.5, 1, k));
  };

  const answers = all(brief, '[data-answer]');
  const cursor = brief.querySelector<HTMLElement>('[data-answer-cursor]')!;
  const ruler = brief.querySelector<HTMLElement>('.ruler')!;
  const filled = Number(ruler.style.getPropertyValue('--at'));
  const checks = all(review, '[data-check]');
  const checked = review.querySelector<HTMLElement>('[data-checked]')!;
  const note = review.querySelector<HTMLElement>('.terminal__note')!;
  const next = all(review, '.terminal__actions a');
  const outputs = all(output, '[data-output]');
  const actions = all(output, '[data-output-actions] > *');

  return [
    {
      stage: brief, tiles: grounds[0], name: 'motion wizard', length: 1.6,
      seek(time) {
        light(0, time);
        // One press of the arrow key at a time, from the last answer up to the first.
        const last = answers.length - 1;
        const at = answers.slice(1).reduce((row, _, press) => row - progress(time, 0.3 + press * 0.22, 0.12, snap), last);
        cursor.style.setProperty('--answer', at.toFixed(3));
        answers.forEach((answer, i) => answer.classList.toggle('chosen', i === Math.round(at)));
        ruler.style.setProperty('--at', (filled * progress(time, 1, 0.5, glide)).toFixed(4));
      },
    },
    {
      stage: review, tiles: grounds[1], name: 'motion preview', length: 1.6,
      seek(time) {
        light(1, time);
        checks.forEach((check, i) => {
          const k = progress(time, 0.2 + i * 0.3, 0.2, snap);
          bring(check.querySelector<HTMLElement>('b')!, k, 4);
          wake(check, k);
        });
        const done = progress(time, 1.15, 0.3, snap);
        bring(checked, done, 0);
        bring(note, done, 0);
        // Dim until the checks are done, and usable all the while.
        for (const action of next) wake(action, done);
      },
    },
    {
      stage: output, tiles: grounds[2], name: 'motion render', length: 1.5,
      seek(time) {
        light(2, time);
        outputs.forEach((file, i) => wake(file, progress(time, 0.2 + i * 0.22, 0.3, snap)));
        actions.forEach((action, i) => wake(action, progress(time, 0.95 + i * 0.1, 0.4, snap)));
      },
    },
  ];
}

function workflow(): StageSequence[] {
  const root = document.querySelector<HTMLElement>('[data-workflow]');
  if (!root) return [];
  const windows = workflowWindows(root);
  const stacked = matchMedia('(max-width: 800px)');
  const beside = matchMedia('(min-width: 801px)');
  const starts = windows.map((_, i) => windows.slice(0, i).reduce((sum, { length }) => sum + length, 0));
  return [
    {
      stage: root, parts: windows.map(({ stage }) => stage), when: beside, length: starts[2] + windows[2].length,
      ...drawn(...windows.map(({ tiles }) => tiles)),
      name: time => windows.findLast((_, i) => time >= starts[i])!.name,
      seek: time => windows.forEach(({ seek }, i) => seek(Math.max(0, time - starts[i]))),
    },
    ...windows.map(({ stage, tiles, name, length, seek }) => ({ stage, scope: stage.closest('li')!, when: stacked, name, length, seek, ...drawn(tiles) })),
  ];
}

/* Brand: the film's own scene in this page's theme, then the sweep to the theme chosen. */
export interface ThemePreview {
  root: HTMLElement;
  image: HTMLImageElement;
  sweep: ReturnType<typeof createThemeSweep>;
  /** The pictures it starts from and ends on. */
  start: string;
  end: string;
}

function brand({ root, image, sweep, start, end }: ThemePreview): StageSequence {
  const host = document.createElement('div');
  host.className = 'theme-preview__film';
  host.setAttribute('aria-hidden', 'true');
  host.hidden = true;
  // The scene opens on an empty frame, so its words wait dim and go as the first block grows.
  const waiting = new Image();
  waiting.className = 'theme-preview__waiting';
  waiting.alt = '';
  waiting.hidden = true;
  image.parentElement!.append(host, waiting);
  /** `type/block-reveal` on three lines, as long as the library makes it. */
  const SCENE = 2.05;
  const SWEEP = SCENE + 0.5;
  const LENGTH = SWEEP + 1.2;
  const crossing = resolveEase('ui.default');
  let film: Mounted | null = null;
  let still = false;
  return {
    stage: image.parentElement!, controls: root, scope: root.closest<HTMLElement>('.chapter')!, length: LENGTH,
    name: time => time < SWEEP ? 'type/block-reveal' : 'craft-reel',
    async prepare() {
      waiting.src = start;
      await sweep.prepare(start, end);
      still = true;
      const reel = await loadFilm('craft-reel');
      const { out: _, ...scene } = reel.scenes.find(({ id }) => id === 'blocks')!;
      host.hidden = false;
      film = await mountFilm(host, { ...reel, theme: { scheme: 'dark', accent: '#B4C5FF' }, scenes: [{ ...scene, hold: 2 }] });
      host.hidden = true;
    },
    ready: () => still && film !== null,
    seek(time) {
      host.hidden = time >= SWEEP;
      const words = DIM * (1 - progress(time, 0, 0.35, even));
      waiting.hidden = words === 0;
      waiting.style.opacity = words.toFixed(3);
      if (time < SWEEP) film?.seek(Math.min(time, SCENE + 0.3));
      sweep.hold(start, end, time < SWEEP ? 0 : crossing(clamp((time - SWEEP) / (LENGTH - SWEEP))));
    },
  };
}

/* Direction: a hold is tuned by hand, then the agent writes a new cut, and the hold stays tuned. */
function direction({ files, hold }: Tune): StageSequence {
  const name = 'blocks';
  const slider = files.querySelector<HTMLElement>(`[data-hold=${name}] .tune-slider`)!;
  const tuned = files.querySelector<HTMLElement>('[data-tuned-text]')!;
  const host = document.createElement('div');
  host.className = 'stage-cursor';
  host.setAttribute('aria-hidden', 'true');
  host.hidden = true;
  files.append(host);
  const lines = all(files, '.code-row').map(row => {
    const lead = document.createElement('span');
    lead.className = 'code-row__lead';
    lead.hidden = true;
    row.append(lead);
    return { row, lead, now: row.querySelector<HTMLElement>('.code-row__now')!, was: row.querySelector<HTMLElement>('.code-row__was')! };
  });

  const params = Object.fromEntries(Object.entries(cursorClick.params).map(([key, spec]) => [key, spec.default]));
  // The button goes down, drags, and comes up with the move's own ring.
  const DOWN = clickAt(params);
  const DRAG = 0.8;
  const RISE = cursorClick.duration({}, params, context) - DOWN;
  const CUT = DOWN + DRAG + RISE + 0.3;
  const WRITE = 1.6;
  const LENGTH = CUT + WRITE + 0.3;
  const [film, final] = [tickOf(0.8), tickOf(1.2)];
  const drag = resolveEase([0.45, 0, 0.15, 1]);
  const write = resolveEase('quart.inOut');

  let cursor: ReturnType<typeof cursorClick.build> | null = null;
  let reach = 0;
  let shown: typeof lines = [];
  let width = 0;
  new ResizeObserver(() => { cursor = null; }).observe(files);
  /** Where the handle is, and the lines this width shows. */
  const lay = () => {
    const box = files.getBoundingClientRect();
    const ruler = slider.getBoundingClientRect();
    const unit = ruler.width / 257;
    const x = ruler.left - box.left + tickX(film) * unit;
    const y = ruler.top - box.top + ruler.height / 2;
    reach = (tickX(final) - tickX(film)) * unit;
    host.replaceChildren();
    const size = [box.width, box.height] as const;
    const at = { to_x: (x / size[0]) * 100, to_y: (y / size[1]) * 100 };
    cursor = cursorClick.build(host, {}, {
      ...params, ...at, from_x: at.to_x + 0.16 * (100 - at.to_x), from_y: Math.min(96, at.to_y + (150 / size[1]) * 100), size: (24 / size[0]) * 100,
    }, { ...context, size: [...size] });
    shown = lines.filter(({ row }) => row.offsetParent);
    width = shown[0].now.clientWidth;
  };

  return {
    stage: files, length: LENGTH,
    name: time => time < CUT ? cursorClick.slug : stripWipe.slug,
    seek(time) {
      if (!cursor) lay();
      const dragged = progress(time, DOWN, DRAG, drag);
      hold(name, Math.round(mix(film, final, dragged)));
      bring(tuned, progress(time, DOWN + DRAG * 0.6, 0.25, snap), 0);
      host.hidden = time <= 0 || time >= CUT;
      if (!host.hidden) {
        cursor!.seek(time < DOWN ? time : Math.max(DOWN, time - DRAG));
        host.style.transform = `translateX(${(dragged * reach).toFixed(2)}px)`;
        host.style.opacity = String(1 - progress(time, CUT - 0.25, 0.2, even));
      }
      const cut = progress(time, CUT, WRITE, even);
      const layout = { mode: 'lead', field: width * 0.08, lag: rowLag(shown.length, 0.04), order: 'down', ease: write };
      shown.forEach(({ lead, now, was }, i) => {
        // The rows run to the right, as the agent writes them.
        const { field: [from, to], shown: open } = rowLayout(cut, i, shown.length, width, layout);
        const done = cut >= 1;
        const written = open ? open[1] - open[0] : 0;
        was.hidden = done;
        lead.hidden = done || to <= 0 || from >= width || cut <= 0;
        now.style.clipPath = done ? '' : `inset(0 ${(width - written).toFixed(1)}px 0 0)`;
        was.style.clipPath = `inset(0 0 0 ${Math.min(width, width - from).toFixed(1)}px)`;
        if (lead.hidden) return;
        lead.style.transform = `translateX(${(width - Math.min(width, to)).toFixed(1)}px)`;
        lead.style.width = `${(Math.min(width, to) - Math.max(0, from)).toFixed(1)}px`;
      });
    },
  };
}

/* Library: each stage plays in its own tiles and ends on its still. */
function moves(stage: HTMLElement): StageSequence {
  const url = media('library-moves.png');
  const tiles = createTiles(stage, url);
  const next = document.createElement('div');
  next.className = 'stage-next';
  next.hidden = true;
  next.style.backgroundImage = `url('${url}')`;
  tiles.canvas.after(next);
  const params = { slant: 20, drift: 8, direction: 'left' };
  /** The bright tile comes to rest at the right edge, and the wipe takes it from there. */
  const RUN = 1.7;
  const WIPE = 1.75;
  const CROSS = Number(slantWipe.duration);
  const LENGTH = WIPE + CROSS + 0.4;
  /** The curve's height in each column: the middle of its brightest tiles. */
  let curve: number[] = [];
  const trace = () => {
    const { columns, rows } = tiles.still!;
    // A column cut by the edge has no whole tiles, so it keeps the height of the one before.
    let last = rows / 2;
    return Array.from({ length: columns }, (_, column) => {
      let weight = 0;
      let sum = 0;
      for (let row = 0; row < rows; row++) {
        const bright = levelAt(tiles.still!, column, row) ** 4;
        weight += bright;
        sum += bright * row;
      }
      if (weight) last = sum / weight;
      return last;
    });
  };
  return {
    stage, scope: stage.closest<HTMLElement>('article')!, name: slantWipe.slug, length: LENGTH, ...drawn(tiles),
    seek(time) {
      const wiping = progress(time, WIPE, CROSS, even);
      stage.toggleAttribute('data-using', time >= WIPE - 0.1 && time < LENGTH);
      next.hidden = wiping <= 0 || wiping >= 1;
      if (wiping >= 1) {
        slantWipe.clear?.(tiles.canvas);
        slantWipe.clear?.(next);
        return tiles.hide();
      }
      slantWipe.apply(tiles.canvas, next, wiping, params, context);
      // The outgoing frame does not change while it is wiped away.
      if (wiping > 0) return;
      if (!curve.length) curve = trace();
      const head = mix(-4, curve.length - 2, progress(time, 0, RUN, travel));
      tiles.draw((column, row, level) => {
        const behind = head - column;
        const passed = clamp(behind / 3 + 0.5);
        const near = Math.hypot(behind, row - curve[column]);
        return Math.max(level * mix(DIM, 0.6, passed),near < 3 ? TOP_LEVEL + 0.5 - near * 1.5 : 0);
      }, 0.5);
    },
  };
}

/** The template's beats and the columns each one's bar covers in the still. */
const beats: [name: string, from: number, to: number][] = [
  ['headline', 4, 10], ['stat', 12, 18], ['prompt', 20, 27], ['result', 28, 36], ['context', 38, 41], ['breadth', 43, 51], ['end', 53, 57],
];
/** The row the bars stand on. */
const BASE = 33;

function stories(stage: HTMLElement): StageSequence {
  const tiles = createTiles(stage, media('library-stories.png'));
  const beat = all(stage, 'dl div')[1].querySelector<HTMLElement>('dd > span:last-child')!;
  const span = beat.textContent!;
  // The library's chart: the baseline first, then each bar after the last.
  const LINE = 0.4;
  const GROW = 0.9;
  const STAGGER = 0.07;
  const PLAY = 1.9;
  const LENGTH = 4.5;
  let tops: number[] = [];
  const owner = (column: number) => beats.findIndex(([, from, to]) => column >= from && column <= to);
  return {
    stage, scope: stage.closest<HTMLElement>('article')!, length: LENGTH, ...drawn(tiles),
    name: time => time < PLAY ? 'scene/bar-chart' : 'narrative/feature-announcement',
    seek(time) {
      const passing = time >= PLAY && time < LENGTH;
      const head = mix(beats[0][1], beats[6][2] + 1, progress(time, PLAY, LENGTH - PLAY - 0.3, even));
      const current = passing ? beats.findIndex(([, , to]) => head <= to + 1) : -1;
      const label = current < 0 ? span : beats[current][0];
      if (beat.textContent !== label) beat.textContent = label;
      if (time >= LENGTH) return tiles.hide();
      const { still } = tiles;
      if (!still) return;
      if (!tops.length) tops = beats.map(([, from, to]) => {
        for (let row = 0; row < BASE; row++) for (let column = from; column <= to; column++) if (levelAt(still, column, row) > 1) return row;
        return BASE;
      });
      const line = progress(time, 0, LINE, grow);
      const heights = beats.map((_, i) => progress(time, LINE / 2 + i * STAGGER, GROW, grow));
      // The bars wait a little dimmer for the playhead, and are back to the still as it leaves.
      const dim = progress(time, PLAY - 0.3, 0.3, even) * (1 - progress(time, LENGTH - 0.4, 0.4, even));
      tiles.draw((column, row, level) => {
        const bar = owner(column);
        // The chart waits dim and whole; the move draws it over itself.
        if (row >= BASE) return level * mix(DIM, 1, clamp(line * still.columns - column + 1));
        if (bar < 0) return level * mix(DIM, 1, line);
        const top = mix(BASE, tops[bar], heights[bar]);
        const rest = row >= top - 0.5 ? level : level * DIM;
        if (!dim) return rest;
        const lit = bar === current ? rest + 1.2 : rest * 0.6;
        const playhead = Math.abs(column + 0.5 - head) < 0.6 ? 5 : 0;
        return mix(rest, Math.max(lit, playhead), dim);
      }, mix(0.5, 1, line));
    },
  };
}

function styles(stage: HTMLElement): StageSequence[] {
  const tiles = createTiles(stage, media('library-styles.png'));
  const inputs = [...stage.querySelectorAll<HTMLInputElement>('input')];
  const scope = stage.closest<HTMLElement>('article')!;
  const beatOf = (name: string) => motionStyles.find(style => style.name === name)!.beat;
  /** A wave of light runs down the columns once a beat. `strength` 0 is the still. */
  const pulse = (time: number, beat: number, strength: number) => {
    const rows = tiles.still?.rows ?? 1;
    tiles.draw((_, row, level) => {
      const behind = (time / beat) * 1.3 - row / rows;
      const wave = behind - Math.floor(behind / 1.3) * 1.3;
      const light = Math.exp(-((wave / 0.28) ** 2)) + Math.exp(-(((wave - 1.3) / 0.12) ** 2));
      return level * mix(1, 0.5 + 0.75 * light, strength);
    }, mix(1, 0.7, strength));
  };
  const [first, then] = ['editorial-type', 'dark-showcase'];
  const TURN = 2 * beatOf(first);
  const LENGTH = TURN + beatOf(then) + 0.4;
  let choice = then;
  const choose = (name: string) => { for (const input of inputs) input.checked = input.value === name; };
  const pace: StageSequence = {
    stage, scope, manual: true, ...drawn(tiles),
    get length() { return Math.max(2, 2 * beatOf(choice)) + 0.4; },
    name: () => choice,
    seek(time) {
      if (time >= this.length) return tiles.hide();
      pulse(time, beatOf(choice), clamp(time / 0.2) * clamp((this.length - time) / 0.4));
    },
  };
  for (const input of inputs) {
    input.disabled = false;
    input.addEventListener('change', () => {
      choice = input.value;
      if (!reduced.matches) player?.ask(pace);
    });
  }
  return [{
    stage, scope, length: LENGTH, ...drawn(tiles),
    name: time => time < TURN ? first : then,
    seek(time) {
      choose(time < TURN ? first : then);
      if (time >= LENGTH) return tiles.hide();
      if (time < TURN) pulse(time, beatOf(first), 1);
      else pulse(time - TURN, beatOf(then), clamp((LENGTH - time) / 0.4));
    },
  }, pace];
}

/** The plane's corners in the still, in tiles: its near edge is lower and wider than its far one. */
const plane = { top: 5, bottom: 33, left: [18, 6], right: [52, 57] } as const;

function footage(stage: HTMLElement): StageSequence {
  const tiles = createTiles(stage, media('library-footage.png'));
  const command = stage.querySelector<HTMLElement>('[data-record-command]')!;
  const [result, output] = all(stage, '[data-record-result]');
  const count = result.querySelector<HTMLElement>('[data-record-frames]')!;
  const tick = result.querySelector<HTMLElement>('.specimen__done')!;
  const frames = Number(count.textContent);
  // Typed and still to come: both keep their place, so the card never changes size.
  const lines = [...command.childNodes].map(node => node.nodeName === 'BR' ? '\n' : node.textContent).join('');
  const typed = document.createElement('span');
  const rest = document.createElement('span');
  rest.style.opacity = String(DIM);
  typed.textContent = lines;
  command.replaceChildren(typed, rest);
  command.style.whiteSpace = 'pre-line';
  const TYPE = 1.7;
  const FILM = 1.9;
  const FILMING = 1.6;
  const LENGTH = 4.4;
  return {
    stage, scope: stage.closest<HTMLElement>('article')!, length: LENGTH, ...drawn(tiles),
    name: time => time < FILM ? 'motion record' : 'rig/footage-plane',
    seek(time) {
      const letters = Math.round(lines.length * progress(time, 0.1, TYPE - 0.1, even));
      if (typed.textContent!.length !== letters) {
        typed.textContent = lines.slice(0, letters);
        rest.textContent = lines.slice(letters);
      }
      const filming = progress(time, FILM, FILMING, even);
      const shot = String(Math.round(frames * filming)).padStart(String(frames).length, ' ');
      if (count.textContent !== shot) count.textContent = shot;
      wake(result, progress(time, FILM - 0.1, 0.2, snap));
      bring(tick, progress(time, FILM + FILMING, 0.2, snap), 0);
      wake(output, progress(time, FILM + FILMING + 0.3, 0.3, snap));
      if (time >= LENGTH) return tiles.hide();
      const { still } = tiles;
      if (!still) return;
      const turned = progress(time, FILM, FILMING, glide);
      const shown = mix(0.65, 1, progress(time, 0, 0.5, snap));
      const { top, bottom, left, right } = plane;
      tiles.draw((column, row, level) => {
        const down = clamp((row - top) / (bottom - top));
        const edges = [mix(left[0], left[1], down), mix(right[0], right[1], down)];
        const flat = [mix(left[1], edges[0], turned), mix(right[1], edges[1], turned)];
        const across = (column - flat[0]) / (flat[1] - flat[0]);
        const from = Math.round(edges[0] + across * (edges[1] - edges[0]));
        return turned < 1 ? levelAt(still, from, row) * mix(0.55, 1, Math.max(turned, 0)) * shown : level;
      }, turned);
    },
  };
}

function library(): StageSequence[] {
  const stage = (id: string) => document.querySelector<HTMLElement>(`[data-library-stage=${id}]`)!;
  return stage('moves') ? [moves(stage('moves')), stories(stage('stories')), ...styles(stage('styles')), footage(stage('footage'))] : [];
}

let player: ReturnType<typeof createPlayer> | undefined;

/** The page's working parts, each null where its markup is missing. */
interface Parts { rail: Rail | null; theme: ThemePreview | null; tune: Tune | null }

export function startStages({ rail, theme, tune }: Parts) {
  const stagehand: Stagehand = {
    ask: sequence => player!.ask(sequence),
    drop: sequence => player!.drop(sequence),
    plays: sequence => player!.plays(sequence),
  };
  player = createPlayer([
    ...(rail ? films(rail, stagehand) : []), ...(theme ? [brand(theme)] : []), ...workflow(), ...(tune ? [direction(tune)] : []), ...library(),
  ]);
}
