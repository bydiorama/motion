/**
 * The page's sequences. Each one plays its stage up to the frame the page rests on, with the
 * library's own curves and numbers. This module loads when the visitor gets close to Films.
 */
import { progress, resolveEase } from '../../../../src/core/ease.ts';
import { slantWipe } from '../../../../src/primitives/transition/slant-wipe.ts';
import { rowLag, rowLayout, stripWipe } from '../../../../src/primitives/transition/strip-wipe.ts';
import { clickAt, cursorClick } from '../../../../src/primitives/ui/cursor-click.ts';
import { threshold } from './band';
import { craft, install } from './closing';
import { columnGroup } from './columns';
import { motionStyles } from './content';
import { loadFilm, mountFilm, type Mounted } from './film';
import { films, type Rail, type Stagehand } from './films';
import { reduced } from './motion';
import { createPlayer, type StageSequence } from './player';
import { clamp } from './position';
import { all, bring, context, defaults, DIM, even, glide, grow, mix, snap, travel, wake } from './stagecraft';
import type { createThemeSweep } from './sweep';
import { amber, curve, cyan, direction as editGround, glow, panel, scatter, violet, workbench } from './grounds';
import { type Cell, surface } from './tiles';
import { tickOf, tickX, type Tune } from './tune';

/* Workflow: three windows, left to right. Stacked on a phone, each plays as it arrives. */
interface Window { length: number; name: string; stage: HTMLElement; seek(time: number): void }

function workflowWindows(root: HTMLElement): Window[] {
  const wells = ['brief', 'review', 'export'].map(kind => root.querySelector<HTMLElement>(`[data-workflow-well=${kind}]`)!);
  const [brief, review, output] = wells;
  const grounds = wells.map(workbench);
  const light = (well: number, time: number) => grounds[well].paint(progress(time, 0, .66, glide));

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
      stage: brief, name: 'motion wizard', length: 1.92,
      seek(time) {
        light(0, time);
        // One press of the arrow key at a time, from the last answer up to the first.
        const last = answers.length - 1;
        const at = answers.slice(1).reduce((row, _, press) => row - progress(time, .32 + press * .26, .17, snap), last);
        cursor.style.setProperty('--answer', at.toFixed(3));
        answers.forEach((answer, i) => answer.classList.toggle('chosen', i === Math.round(at)));
        ruler.style.setProperty('--at', (filled * progress(time, 1.04, .5, glide)).toFixed(4));
      },
    },
    {
      stage: review, name: 'motion preview', length: 2.08,
      seek(time) {
        light(1, time);
        checks.forEach((check, i) => {
          const k = progress(time, .24 + i * .32, .25, snap);
          bring(check.querySelector<HTMLElement>('b')!, k, 4);
          wake(check, k);
        });
        const done = progress(time, 1.23, .32, snap);
        bring(checked, done, 0);
        bring(note, done, 0);
        // Dim until the checks are done, and usable all the while.
        for (const action of next) wake(action, done);
      },
    },
    {
      stage: output, name: 'motion render', length: 2.05,
      seek(time) {
        light(2, time);
        outputs.forEach((file, i) => wake(file, progress(time, .24 + i * .24, .32, snap)));
        actions.forEach((action, i) => wake(action, progress(time, 1.08 + i * .12, .32, snap)));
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
  const terminals = all(root, '.terminal');
  const starts = windows.map((_, i) => windows.slice(0, i).reduce((sum, { length }) => sum + length, 0));
  return [
    {
      stage: root, parts: terminals, visible: 1, when: beside, length: starts[2] + windows[2].length,
      name: time => windows.findLast((_, i) => time >= starts[i])!.name,
      seek: time => windows.forEach(({ seek }, i) => seek(Math.max(0, time - starts[i]))),
    },
    ...windows.map(({ stage, name, length, seek }, i) => ({ stage, parts: [terminals[i]], visible: 1, scope: stage.closest('li')!, when: stacked, name, length, seek })),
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
  const SWEEP = SCENE + .68;
  const CROSS = 1.38;
  const LENGTH = SWEEP + CROSS + .63;
  // Ease in and out at the edges. Give the dither band time to cross the words.
  const crossing = resolveEase('sine.inOut');
  let film: Mounted | null = null;
  let still = false;
  return {
    stage: image.parentElement!, controls: root, anytime: true, scope: root.closest<HTMLElement>('.chapter')!, length: LENGTH,
    name: time => time < SWEEP ? 'type/block-reveal' : 'craft-reel',
    async prepare() {
      await sweep.prepare(start, end);
      still = true;
      const reel = await loadFilm('craft-reel');
      const { out: _, ...scene } = reel.scenes.find(({ id }) => id === 'blocks')!;
      host.hidden = false;
      // The full reel's poster time is outside this isolated scene.
      film = await mountFilm(host, { ...reel, poster: 2.2, scenes: [{ ...scene, hold: 2 }] });
      host.hidden = true;
    },
    ready: () => still && film !== null,
    seek(time) {
      host.hidden = time >= SWEEP;
      // Keep the first themed still readable while the stage waits below the
      // fold. Let the growing blocks cover it before their words are revealed.
      if (time < SWEEP) {
        host.style.opacity = String(progress(time, .25, .39, glide));
        film?.seek(Math.min(time, SCENE + .3));
      }
      sweep.hold(start, end, time < SWEEP ? 0 : crossing(clamp((time - SWEEP) / CROSS)));
    },
  };
}

/* Direction: a hold is tuned by hand, then the agent writes a new cut, and the hold stays tuned. */
function direction({ files, hold }: Tune): StageSequence {
  const field = editGround(files);
  files.addEventListener('input', event => {
    const input = event.target;
    if (input instanceof HTMLInputElement && input.type === 'range' && !reduced.matches)
      field.paint(Number(input.value) / Number(input.max));
  });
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

  const params = defaults(cursorClick.params);
  // The button goes down, drags, and comes up with the move's own ring.
  const DOWN = clickAt(params);
  const DRAG = 1.02;
  const RISE = cursorClick.duration({}, params, context) - DOWN;
  const CUT = DOWN + DRAG + RISE + .52;
  const WRITE = 1.36;
  const LENGTH = CUT + WRITE + .7;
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
    stage: files, parts: [files.querySelector<HTMLElement>('.direction-code')!, slider], length: LENGTH,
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
      field.paint(.58 * dragged + .42 * cut);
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

/* Library: a tracing point folds the arc, then the slanted edge cuts to its return. */
function moves(stage: HTMLElement): StageSequence {
  const draw = (cell: Cell, t: number, tracing = 0) => {
    const { u, v } = cell;
    const d = v - (.14 + .74 * Math.exp(-5.65 * u));
    const distance = d / (1 + .85 * Math.exp(-8 * u));
    const light = (1.1 * glow(distance / .2) + 5.28 * glow(distance / .067)) * clamp(.26 + u * 2.68);
    if (!tracing) return scatter(cell, light);
    const behind = t * 64 - 4 - u * 62;
    const near = Math.hypot(behind, d * 37);
    const wake = behind > 0 ? Math.exp(-behind / 9) * clamp(1 - Math.abs(d) * 7.4) : 0;
    const level = light * (mix(DIM, .6, clamp(behind / 3 + .5)) + .36 * wake);
    return Math.max(scatter(cell, level), 1 - near * .23);
  };
  const arc = surface(stage, draw, panel(curve));
  arc.paint(1, 0);
  const next = surface(stage, cell => draw(cell, 1), panel(curve));
  next.layer.hidden = true;
  const params = { slant: 20, drift: 8, direction: 'left' };
  const RUN = 1.52;
  const WIPE = RUN + .31;
  const CROSS = Number(slantWipe.duration);
  const LENGTH = WIPE + CROSS + .62;
  return {
    stage, scope: stage.closest<HTMLElement>('article')!, name: slantWipe.slug, length: LENGTH,
    seek(time) {
      const wiping = progress(time, WIPE, CROSS, even);
      stage.toggleAttribute('data-using', time >= WIPE - .1 && time < LENGTH);
      next.layer.hidden = wiping <= 0 || wiping >= 1;
      arc.paint(progress(time, 0, RUN, travel), wiping >= 1 ? 0 : 1);
      if (!next.layer.hidden) slantWipe.apply(arc.layer, next.layer, wiping, params, context);
      else {
        slantWipe.clear?.(arc.layer);
        slantWipe.clear?.(next.layer);
      }
    },
  };
}

// Keep the timing and heights of the original 62 × 37 chart independent of bar width.
const beats: [name: string, end: number, top: number][] = [
  ['headline', 11, 19], ['stat', 19, 17], ['prompt', 28, 14], ['result', 37, 10],
  ['context', 42, 21], ['breadth', 52, 15], ['end', 58, 18],
];

function stories(stage: HTMLElement): StageSequence {
  const beat = all(stage, 'dl div')[1].querySelector<HTMLElement>('dd > span:last-child')!;
  const span = beat.textContent!;
  // The library's chart: the baseline first, then each bar after the last.
  const LINE = 0.4;
  const GROW = 0.9;
  const STAGGER = .09;
  const PLAY = 1.94;
  const LENGTH = 4.92;
  const heights = beats.map(() => 1);
  const chart = columnGroup(beats.length, 54 / 62);
  let current = -1;
  let line = 1;
  const bars = surface(stage, (cell, head, dim) => {
    const grid = chart(cell.span);
    const i = grid.index(cell.col);
    if (i < 0) return 0;
    const y = cell.v * 37;
    const dust = threshold(cell.col, cell.row) < .07 ? 1.01 : .29;
    if (y >= 35) return dust / 7;
    const top = beats[i][2];
    const level = y < top ? dust : 6.12 - (y - top) / (35 - top) * 2.94;
    const shown = y >= 33 ? clamp((line - cell.u) * 62) : clamp(y + .5 - 33 + (33 - top) * heights[i]);
    const rest = level * mix(DIM, 1, shown);
    const lit = i === current ? rest + 1.2 : rest * .6;
    const playhead = i === current ? 5 * clamp(1.2 - Math.abs(cell.col - grid.marker(i, head))) : 0;
    return scatter(cell, y >= 33 ? rest : mix(rest, Math.max(lit, playhead), dim), .69);
  }, panel(violet));
  bars.paint(1, 0); // Start on the resting chart even when reduced motion skips playback.
  return {
    stage, scope: stage.closest<HTMLElement>('article')!, length: LENGTH,
    name: time => time < PLAY ? 'scene/bar-chart' : 'narrative/feature-announcement',
    seek(time) {
      const passing = time >= PLAY && time < LENGTH - .43;
      const head = mix(4, 58, progress(time, PLAY, LENGTH - PLAY - .43, even));
      current = passing ? beats.findIndex(([, end]) => head <= end) : -1;
      const label = current < 0 ? span : beats[current][0];
      if (beat.textContent !== label) beat.textContent = label;
      line = progress(time, 0, LINE, grow);
      beats.forEach((_, i) => { heights[i] = progress(time, LINE / 2 + i * STAGGER, GROW, grow); });
      const dim = progress(time, PLAY - .3, .3, even) * (1 - progress(time, LENGTH - .7, .27, even));
      const start = current > 0 ? beats[current - 1][1] : 4;
      const within = current < 0 ? 1 : (head - start) / (beats[current][1] - start);
      bars.paint(within, dim, time < PLAY);
    },
  };
}

function styles(stage: HTMLElement): StageSequence[] {
  // Height, shoulder width, density and peak ink across the full light field.
  // Keep the longer trail on the right in the original crop, even on narrow screens.
  const lights = [
    [.34, .27, .33, 3.17], [.4, .22, .76, 3.47], [.41, .19, .9, 4.35],
    [.412, .2, .94, 4.55], [.425, .35, .91, 4.78], [.47, .46, .75, 3.5], [.35, .52, .33, 3.1],
  ];
  const group = columnGroup(7);
  const rhythm = surface(stage, (cell, phase, strength) => {
    if (group(cell.span).index(cell.col) < 0) return 0;
    const { u, v } = cell;
    const zone = Math.min(lights.length - 1, Math.floor(lights.length * u));
    const behind = phase * 1.3 - v - .09 * Math.sin(u * 11) + .022;
    const wave = behind - Math.floor(behind / 1.3) * 1.3;
    const light = glow(wave / .30) + glow((wave - 1.3) / .134);
    const [height, shoulder, density, peak] = lights[zone];
    const fall = clamp(1 - (v - height) / shoulder);
    const sparks = zone >= 5 ? .31 * clamp((1 - v) * 5) : 0;
    const weight = density * mix(sparks, 1, fall * fall);
    const ink = mix(3.13, peak, clamp((height + .19 - v) * 3.3));
    // The light moves through fixed gaps. As the wave leaves the picker, only
    // isolated full-colour sparks on the right catch it before the next beat.
    const charge = ink * (.5 + .75 * light);
    const active = clamp((charge - 2.43) * .98);
    const at = threshold(cell.col + (cell.row >> 2), cell.row + (cell.col >> 2));
    const coverage = clamp((weight * mix(1, active, strength) - at) * 17 + .51);
    const ground = .19 + strength * (.34 + .5 * clamp((weight - at) * 5 + .5)) * clamp(1.26 - v);
    const level = mix(ink, Math.max(3, charge + .85 * v), strength) + .54 * (.5 - threshold(cell.row, cell.col));
    return mix(ground, level, coverage) / 7;
  }, panel(amber));
  rhythm.paint(0, 0);
  const inputs = [...stage.querySelectorAll<HTMLInputElement>('input')];
  const scope = stage.closest<HTMLElement>('article')!;
  const beatOf = (name: string) => motionStyles.find(style => style.name === name)!.beat;
  const pulse = (time: number, beat: number, strength: number) => rhythm.paint(time / beat, strength);
  const [first, then] = ['editorial-type', 'dark-showcase'];
  const TURN = 2 * beatOf(first);
  const LENGTH = TURN + beatOf(then) + .65;
  let choice = then;
  const choose = (name: string) => { for (const input of inputs) input.checked = input.value === name; };
  const pace: StageSequence = {
    stage, scope, manual: true,
    get length() { return Math.max(2, 2 * beatOf(choice)) + 0.4; },
    name: () => choice,
    seek(time) {
      if (time >= this.length) return rhythm.paint(0, 0);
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
    stage, scope, length: LENGTH,
    name: time => time < TURN ? first : then,
    seek(time) {
      choose(time < TURN ? first : then);
      if (time >= LENGTH) return rhythm.paint(0, 0);
      if (time < TURN) pulse(time, beatOf(first), clamp((TURN - time) / .22));
      else pulse(time - TURN, beatOf(then), clamp((time - TURN) / .22) * clamp((LENGTH - time) / .65));
    },
  }, pace];
}

/** The plane's corners on a 62 by 37 grid: its near edge is lower and wider than its far one. */
const plane = { top: 5, bottom: 33, left: [18, 6], right: [52, 57] } as const;

function footage(stage: HTMLElement): StageSequence {
  const field = surface(stage, (cell, turned, filming) => {
    const { u, v } = cell;
    const down = (37 * v - plane.top) / (plane.bottom - plane.top);
    if (down < 0 || down > 1) return 0;
    const depth = turned * (1 - down);
    const left = mix(plane.left[1], plane.left[0], depth) / 62;
    const right = mix(plane.right[1], plane.right[0], depth) / 62;
    if (u < left || u > right) return 0;
    const edge = Math.min((u - left) * 62, (right - u) * 62, down * 28);
    const scan = clamp(1 - Math.abs(down - filming * 1.3 + .15) * 7);
    const border = edge < 1.25 && (down < .065 || cell.row % 2) ? 6.09 : 0;
    const level = Math.max(border, (2.86 + 1.78 * u) * (1 - .78 * down));
    return scatter(cell, level * mix(.39, 1, turned) * (1 + scan * .42), .68);
  }, panel(cyan));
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
  const TYPE = 1.48;
  const FILM = TYPE + .32;
  const FILMING = 1.68;
  const LENGTH = FILM + FILMING + 1.36;
  return {
    stage, scope: stage.closest<HTMLElement>('article')!, length: LENGTH,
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
      field.paint(progress(time, FILM, FILMING, glide), filming);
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
    ask: (sequence, how) => player!.ask(sequence, how),
    stop: sequence => player!.stop(sequence),
    drop: sequence => player!.drop(sequence),
  };
  player = createPlayer([
    ...(rail ? films(rail, stagehand) : []), ...(theme ? [brand(theme)] : []), ...workflow(), ...(tune ? [direction(tune)] : []), ...library(),
    ...craft(), ...install(),
  ]);
}
