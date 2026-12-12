import { arrived, bandCentre, MIX, REACH, SLOPE, threshold, TILE, tileLevel } from './band';
import { bandRoles, colours } from './colours';
import { duration, ease, reduced } from './motion';

/** The film's own frame shows three lines at the same heights in every theme. These part them, as shares of the height. */
const LINES = [0, 0.417, 0.593, 1];
/** The approved still's cell, in px, at its 776px width. */
const CELL = 7 / 776;

/** A theme's picture, split into its ground and the words on it, at the preview's own pixels. */
interface Look {
  source: string;
  ground: string;
  words: HTMLCanvasElement;
  /** Cells a letter touches. A tile never sits on those. */
  covered: Uint8Array;
}
interface Grid { width: number; height: number; cell: number; columns: number; rows: number }

const load = async (source: string) => {
  const picture = new Image();
  picture.src = source;
  await picture.decode();
  return picture;
};

/** Splits a flat picture into its ground colour and its words, with their smooth edges as alpha. */
function readLook(picture: HTMLImageElement, source: string, grid: Grid): Look {
  const { width, height, cell, columns, rows } = grid;
  const words = document.createElement('canvas');
  words.width = width;
  words.height = height;
  const context = words.getContext('2d', { willReadFrequently: true })!;
  const fit = Math.max(width / picture.naturalWidth, height / picture.naturalHeight);
  const size = [picture.naturalWidth * fit, picture.naturalHeight * fit] as const;
  context.drawImage(picture, (width - size[0]) / 2, (height - size[1]) / 2, ...size);
  const image = context.getImageData(0, 0, width, height);
  const { data } = image;
  const [r, g, b] = data;
  const away = (i: number) => Math.abs(data[i] - r) + Math.abs(data[i + 1] - g) + Math.abs(data[i + 2] - b);
  const covered = new Uint8Array(columns * rows);
  for (let line = 1; line < LINES.length; line++) {
    const from = Math.round(LINES[line - 1] * height) * width * 4;
    const to = Math.round(LINES[line] * height) * width * 4;
    let ink = from;
    for (let i = from; i < to; i += 4) if (away(i) > away(ink)) ink = i;
    const colour = data.slice(ink, ink + 3);
    const full = away(ink) || 1;
    for (let i = from; i < to; i += 4) {
      const alpha = away(i) / full;
      data.set(colour, i);
      data[i + 3] = alpha * 255;
      if (alpha < 0.1) continue;
      // A letter also clears the cell it only just misses.
      const x = (i / 4) % width;
      const y = Math.floor(i / 4 / width);
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const column = Math.floor((x + dx) / cell);
        const row = Math.floor((y + dy) / cell);
        if (column >= 0 && row >= 0 && column < columns && row < rows) covered[row * columns + column] = 1;
      }
    }
  }
  context.putImageData(image, 0, 0);
  return { source, ground: `rgb(${r} ${g} ${b})`, words, covered };
}

/**
 * Sweeps a picture from one theme to the next. The canvas lies over the image only while a band
 * crosses it. A choice made during a sweep sends a second band after the first, so nothing
 * jumps: each band brings in its own theme over whatever it meets.
 */
export function createThemeSweep(image: HTMLImageElement, start: string) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  canvas.hidden = true;
  canvas.setAttribute('aria-hidden', 'true');
  image.after(canvas);
  const inks = colours(image, bandRoles);
  const pictures = new Map<string, Promise<HTMLImageElement>>();
  const looks = new Map<string, Look>();
  let grid: Grid | null = null;
  let base: Look | null = null;
  let sweeps: { look: Look; clock: Animation }[] = [];
  /** The theme the last band is bringing in, and the one last asked for, which may still be loading. */
  let shown = start;
  let chosen = start;
  let latest = 0;
  let frame = 0;

  const picture = (source: string) => {
    if (!pictures.has(source)) pictures.set(source, load(source));
    return pictures.get(source)!;
  };
  const measure = () => {
    const scale = Math.min(3, devicePixelRatio || 1);
    const width = Math.round(image.clientWidth * scale);
    const height = Math.round(image.clientHeight * scale);
    if (grid?.width === width && grid.height === height) return;
    const cell = Math.max(3, Math.round(width * CELL));
    grid = { width, height, cell, columns: Math.ceil(width / cell), rows: Math.ceil(height / cell) };
    canvas.width = width;
    canvas.height = height;
    looks.clear();
  };
  const read = async (source: string) => {
    const loaded = await picture(source);
    measure();
    if (!looks.has(source)) looks.set(source, readLook(loaded, source, grid!));
    return looks.get(source)!;
  };

  /** Puts the canvas away. The image under it already shows the last theme chosen. */
  const finish = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const { clock } of sweeps) clock.cancel();
    sweeps = [];
    base = null;
    canvas.hidden = true;
  };

  const draw = (crossing = sweeps.map(({ look, clock }) => ({ look, at: Number(clock.effect?.getComputedTiming().progress ?? 1) }))) => {
    if (!context || !grid || !base) return;
    const { width, height, cell, columns, rows } = grid;
    const tile = Math.round(cell * TILE);
    const inset = Math.floor((cell - tile) / 2);
    const bands = crossing.map(({ look, at }) => ({ look, centre: bandCentre(at, columns, rows) }));
    const centreAt = (centre: number, row: number) => centre - SLOPE * (row + 0.5 - rows / 2);

    // Each line is whole in one theme, and changes as the band's centre passes its middle.
    const lines = LINES.slice(1).map((end, i) => {
      const middle = ((LINES[i] + end) / 2) * rows;
      return bands.reduce((look, band) => centreAt(band.centre, middle) < columns / 2 ? band.look : look, base!);
    });

    context.fillStyle = base.ground;
    context.fillRect(0, 0, width, height);
    const levels = new Uint8Array(columns * rows);
    for (const { look, centre } of bands) {
      context.fillStyle = look.ground;
      for (let row = 0; row < rows; row++) {
        const middle = centreAt(centre, row);
        const solid = Math.max(0, Math.ceil(middle + MIX));
        context.fillRect(solid * cell, row * cell, width, cell);
        const last = Math.min(columns, Math.ceil(middle + REACH));
        for (let column = Math.max(0, Math.floor(middle - REACH)); column < last; column++) {
          const distance = column + 0.5 - middle;
          const at = threshold(column, row);
          if (column < solid && arrived(distance, at)) context.fillRect(column * cell, row * cell, cell, cell);
          const index = row * columns + column;
          levels[index] = Math.max(levels[index], tileLevel(distance, at));
        }
      }
    }
    for (let i = 0; i < levels.length; i++) {
      if (!levels[i]) continue;
      const row = Math.floor(i / columns);
      const line = LINES.findIndex(end => row < end * rows) - 1;
      if (lines[line].covered[i]) continue;
      context.fillStyle = inks[levels[i] - 1];
      context.fillRect((i % columns) * cell + inset, row * cell + inset, tile, tile);
    }
    lines.forEach((look, i) => {
      const top = Math.round(LINES[i] * height);
      const tall = Math.round(LINES[i + 1] * height) - top;
      context.drawImage(look.words, 0, top, width, tall, 0, top, width, tall);
    });
  };
  const step = () => {
    while (sweeps.length && sweeps[0].clock.playState === 'finished') base = sweeps.shift()!.look;
    if (!sweeps.length) return finish();
    draw();
    frame = requestAnimationFrame(step);
  };

  /** Shows a theme at once. */
  const show = (source: string) => {
    latest++;
    finish();
    chosen = shown = image.src = source;
  };
  /** Sweeps from the theme on show to another. */
  const sweep = async (source: string) => {
    const turn = ++latest;
    chosen = source;
    // Back to the theme already on show, before the last choice had loaded.
    if (shown === source) return;
    if (reduced.matches || !context) return show(source);
    try {
      const look = await read(source);
      if (turn !== latest) return;
      base ??= await read(shown);
      if (turn !== latest) return;
      if (look.words.width !== base.words.width) return show(source);
      const clock = canvas.animate([], { duration: 3 * duration('enter'), easing: ease('default'), fill: 'forwards' });
      sweeps.push({ look, clock });
    } catch {
      return show(source);
    }
    draw();
    canvas.hidden = false;
    shown = image.src = source;
    if (!frame) frame = requestAnimationFrame(step);
  };
  /** Draws the sweep between two prepared themes at a point, for a sequence that keeps its own time. */
  const hold = (from: string, to: string, at: number) => {
    const look = looks.get(to);
    const start = looks.get(from);
    if (at <= 0 || at >= 1 || !look || !start) {
      const still = at < 1 ? from : to;
      if (shown !== still || !canvas.hidden) show(still);
      return;
    }
    if (chosen !== to) {
      show(to);
      base = start;
    }
    draw([{ look, at }]);
    canvas.hidden = false;
  };
  const stop = () => { if (sweeps.length) show(chosen); };
  new ResizeObserver(() => {
    if (grid && Math.round(image.clientWidth * Math.min(3, devicePixelRatio || 1)) !== grid.width) stop();
  }).observe(image);
  reduced.addEventListener('change', stop);

  return { show, sweep, hold, prepare: (...sources: string[]) => Promise.all(sources.map(read)).then(() => {}) };
}
