/**
 * The page's sequences. Each one plays its stage up to the frame the page rests on, with the
 * library's own curves and numbers. This module loads when the visitor gets close to Films.
 */
import { progress, resolveEase } from '../../../../src/core/ease.ts';
import { slantWipe } from '../../../../src/primitives/transition/slant-wipe.ts';
import { media, motionStyles } from './content';
import { loadFilm, mountFilm, type Mounted } from './film';
import { reduced } from './motion';
import { createPlayer, type StageSequence } from './player';
import { clamp } from './position';
import type { createThemeSweep } from './sweep';
import { createTiles, levelAt, TOP_LEVEL, type Tiles } from './tiles';

const snap = resolveEase('snap.out');
const glide = resolveEase('cubic.inOut');
const grow = resolveEase('quint.out');
const even = resolveEase('linear');
const mix = (from: number, to: number, k: number) => from + (to - from) * k;

const all = (root: ParentNode, selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
/** Brings an element in by `k`, rising a few px. At 1 it is back to its own styles. */
function bring(element: HTMLElement, k: number, rise = 6) {
  element.style.opacity = k >= 1 ? '' : k.toFixed(3);
  element.style.transform = k >= 1 || !rise ? '' : `translateY(${((1 - k) * rise).toFixed(2)}px)`;
}

/* Workflow: three windows, left to right. Stacked on a phone, each plays as it arrives. */
interface Window { length: number; name: string; stage: HTMLElement; seek(time: number): void }

function workflowWindows(root: HTMLElement): Window[] {
  const [brief, review, output] = ['brief', 'review', 'export'].map(kind => root.querySelector<HTMLElement>(`[data-workflow-well=${kind}]`)!);
  const light = (well: HTMLElement, time: number) => {
    const k = progress(time, 0, 0.4, snap);
    well.style.setProperty('--lit', k >= 1 ? '1' : mix(0.45, 1, k).toFixed(3));
  };

  const answers = all(brief, '[data-answer]');
  const cursor = brief.querySelector<HTMLElement>('[data-answer-cursor]')!;
  const ruler = brief.querySelector<HTMLElement>('.ruler')!;
  const filled = Number(ruler.style.getPropertyValue('--at'));
  const checks = all(review, '[data-check]');
  const checked = review.querySelector<HTMLElement>('[data-checked]')!;
  const note = review.querySelector<HTMLElement>('.terminal__note')!;
  const outputs = all(output, '[data-output]');
  const actions = all(output, '[data-output-actions] > *');

  return [
    {
      stage: brief, name: 'motion wizard', length: 1.6,
      seek(time) {
        light(brief, time);
        // One press of the arrow key at a time, from the last answer up to the first.
        const last = answers.length - 1;
        const at = answers.slice(1).reduce((row, _, press) => row - progress(time, 0.3 + press * 0.22, 0.12, snap), last);
        cursor.style.setProperty('--answer', at.toFixed(3));
        answers.forEach((answer, i) => answer.classList.toggle('chosen', i === Math.round(at)));
        ruler.style.setProperty('--at', (filled * progress(time, 1, 0.5, glide)).toFixed(4));
      },
    },
    {
      stage: review, name: 'motion preview', length: 1.6,
      seek(time) {
        light(review, time);
        checks.forEach((check, i) => {
          const k = progress(time, 0.2 + i * 0.3, 0.2, snap);
          bring(check.querySelector<HTMLElement>('b')!, k, 4);
          bring(check, mix(0.5, 1, k), 0);
        });
        const done = progress(time, 1.15, 0.3, snap);
        bring(checked, done, 0);
        bring(note, done, 0);
      },
    },
    {
      stage: output, name: 'motion render', length: 1.5,
      seek(time) {
        light(output, time);
        outputs.forEach((file, i) => bring(file, progress(time, 0.2 + i * 0.22, 0.3, snap)));
        actions.forEach((action, i) => bring(action, progress(time, 0.95 + i * 0.1, 0.4, snap), 0));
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
      stage: root, when: beside, length: starts[2] + windows[2].length,
      name: time => windows.findLast((_, i) => time >= starts[i])!.name,
      seek: time => windows.forEach(({ seek }, i) => seek(Math.max(0, time - starts[i]))),
    },
    ...windows.map(({ stage, name, length, seek }) => ({ stage, scope: stage.closest('li')!, when: stacked, name, length, seek })),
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
  image.parentElement!.append(host);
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
      if (time < SWEEP) film?.seek(Math.min(time, SCENE + 0.3));
      sweep.hold(start, end, time < SWEEP ? 0 : crossing(clamp((time - SWEEP) / (LENGTH - SWEEP))));
    },
  };
}

/* Library: each stage plays in its own tiles and ends on its still. */
/** The tiles load as their stage comes near, and the sequence waits for them. */
const drawn = (tiles: Tiles) => ({ prepare: () => tiles.load(), ready: () => tiles.still !== null });

function moves(stage: HTMLElement): StageSequence {
  const url = media('library-moves.png');
  const tiles = createTiles(stage, url);
  const next = document.createElement('div');
  next.className = 'stage-next';
  next.hidden = true;
  next.style.backgroundImage = `url('${url}')`;
  tiles.canvas.after(next);
  const params = { slant: 20, drift: 8, direction: 'left' };
  const context = { ease: resolveEase } as unknown as Parameters<typeof slantWipe.apply>[4];
  const RUN = 2.2;
  const WIPE = 2.6;
  const CROSS = Number(slantWipe.duration);
  const LENGTH = WIPE + CROSS + 0.4;
  /** The curve's height in each column: the middle of its brightest tiles. */
  let curve: number[] = [];
  const trace = () => {
    const { columns, rows } = tiles.still!;
    return Array.from({ length: columns }, (_, column) => {
      let weight = 0;
      let sum = 0;
      for (let row = 0; row < rows; row++) {
        const bright = levelAt(tiles.still!, column, row) ** 4;
        weight += bright;
        sum += bright * row;
      }
      return weight ? sum / weight : rows / 2;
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
      const head = mix(-4, curve.length + 4, progress(time, 0, RUN, glide));
      tiles.draw((column, row, level) => {
        const behind = head - column;
        const passed = clamp(behind / 3 + 0.5);
        const near = Math.hypot(behind, row - curve[column]);
        return Math.max(level * mix(0.2, 0.5, passed), near < 3 ? TOP_LEVEL + 0.5 - near * 1.5 : 0);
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
        if (row >= BASE) return level * clamp(line * still.columns - column + 1);
        if (bar < 0) return level * line;
        const top = mix(BASE, tops[bar], heights[bar]);
        const rest = row >= top - 0.5 ? level : 0;
        if (!dim) return rest;
        const lit = bar === current ? rest + 1.2 : rest * 0.6;
        const playhead = Math.abs(column + 0.5 - head) < 0.6 ? 5 : 0;
        return mix(rest, Math.max(lit, playhead), dim);
      }, line);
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
  rest.style.opacity = '0';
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
      bring(result, progress(time, FILM - 0.1, 0.2, snap), 4);
      bring(tick, progress(time, FILM + FILMING, 0.2, snap), 0);
      bring(output, progress(time, FILM + FILMING + 0.3, 0.3, snap), 4);
      if (time >= LENGTH) return tiles.hide();
      const { still } = tiles;
      if (!still) return;
      const turned = progress(time, FILM, FILMING, glide);
      const shown = progress(time, 0, 0.5, snap);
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

export function startStages(theme: ThemePreview | null) {
  player = createPlayer([...(theme ? [brand(theme)] : []), ...workflow(), ...library()]);
}
