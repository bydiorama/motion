import { chapterProgress, chapters, REST_SECONDS } from './opening.ts';
import { activeChapter, clamp } from './position.ts';

/**
 * The opening's pixel ground: a brightness field, ordered-dithered into the periwinkle levels of
 * the approved stills on a 10px grid. Every frame comes from its time alone, so scrubbing back
 * redraws exactly what was there. The first chapter is the approved still itself, read tile by
 * tile, so the rest frame matches it.
 */
const TILE = 10;
/** Tile edge per level, in CSS px, measured from the still. Level 0 is the page ground and draws nothing. */
const SIZES = [0, 3, 5, 6, 7, 8, 8, 9];
const TOP = SIZES.length - 1;
/** The still's size in tiles. */
const STILL = { columns: 144, rows: 90 };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(value => (value + 0.5) / 16);
/** Seconds over which one chapter's field dissolves into the next. */
const DISSOLVE = 0.45;
/** How fast the still's streaks drift, in tiles per second. */
const DRIFT = 5;
const starts = chapters.map(({ start }) => start);

const smooth = (from: number, to: number, value: number) => {
  const k = clamp((value - from) / (to - from));
  return k * k * (3 - 2 * k);
};
const bump = (value: number, width: number) => Math.exp(-(value * value) / (width * width));

/** A frame point: `x` and `y` over the whole stage, `u` and `v` over the art box beside the headline. */
interface Point { x: number; y: number; u: number; v: number; ratio: number }
/** Brightness at a point, for chapter progress `p` and film time `t`. */
type Field = (point: Point, p: number, t: number) => number;

const blocks: Field = ({ u, v }, p) => {
  const row = Math.floor(v * 3);
  if (row < 0 || row > 2 || v * 3 - row > 0.72) return 0;
  const edge = -0.1 + 1.15 * smooth(0.1 + row * 0.16, 0.66 + row * 0.16, p);
  return u < edge || u > 1 ? 0 : 0.34 + 0.2 * u + 0.6 * bump(u - edge, 0.07);
};

const glyphs = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
const numbers: Field = ({ u, v, ratio }, p) => {
  const count = 1 + p * 8;
  // Each digit holds, then rolls up to the next one.
  const roll = smooth(0.55, 1, count % 1);
  const cell = Math.min(ratio / 7, 0.2);
  const column = Math.floor(((u - 0.5) * ratio) / cell + 3.5);
  const line = v / cell + (column > 3 ? roll * 6 : 0);
  if (column < 0 || column > 6 || column === 3 || v < 0 || v > cell * 5) return 0;
  const digit = column > 3 ? Math.min(9, Math.floor(count) + (line >= 6 ? 1 : 0)) : 0;
  const row = Math.floor(line % 6);
  if (row > 4 || glyphs[digit][row * 3 + (column % 4)] !== '1') return 0;
  return 0.92 - 0.6 * v;
};

const shapes: Field = ({ u, v, ratio }, p) => {
  const dx = Math.abs((u - 0.5) * ratio);
  const dy = Math.abs(v - 0.5);
  const power = 2 + 8 * smooth(0.25, 0.75, p);
  const reach = (dx ** power + dy ** power) ** (1 / power);
  const body = 0.26 + 0.08 * p;
  const ring = bump(Math.hypot(dx, dy) - 0.2 - 0.75 * p, 0.05) * (1 - 0.75 * p);
  return Math.max(reach < body ? 0.3 + 0.7 * (reach / body) ** 3 : 0, ring);
};

const panel: Field = ({ u, v, ratio }, p) => {
  const open = smooth(0, 0.3, p);
  if (u < 0 || u > 1 || v < 0 || v > 0.2 + 0.8 * open) return 0;
  const edge = Math.min(u * ratio, (1 - u) * ratio, v, 0.2 + 0.8 * open - v);
  if (edge < 0.022) return 0.72;
  if (v < 0.13) return 0.4;
  const row = Math.floor((v - 0.2) / 0.2);
  const inRow = (v - 0.2) / 0.2 - row;
  const length = [0.8, 0.56, 0.7, 0.4][row] * smooth(0.2 + row * 0.13, 0.5 + row * 0.13, p);
  if (row >= 0 && row < 4 && inRow < 0.5 && u > 0.07 && u < 0.07 + length) return 0.5 + 0.5 * bump(u - 0.07 - length, 0.08);
  return 0.1;
};

const ending: Field = ({ x, y }, p, t) => {
  const side = Math.min(x, 1 - x) + 0.05 * Math.sin(y * 7 + t);
  const rise = smooth(0, 0.7, p);
  return rise * Math.max(bump(side, 0.13), 0.75 * bump(Math.min(y, 1 - y), 0.09)) * (0.8 + 0.2 * Math.sin(y * 18 - t * 2));
};

/** The first chapter has no field: it is the still, drifting. */
const fields: (Field | null)[] = [null, blocks, numbers, shapes, panel, ending];

const channels = (colour: string) => (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);

/** Reads the still's level (0–1) and soft glow (0–1) at every tile. */
function readStill(image: HTMLImageElement, levels: number[][]) {
  const { columns, rows } = STILL;
  const canvas = document.createElement('canvas');
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingEnabled = false;
  const sample = (shift: number) => {
    context.clearRect(0, 0, columns, rows);
    context.drawImage(image, shift, shift, columns, rows);
    return context.getImageData(0, 0, columns, rows).data;
  };
  const light = new Float32Array(columns * rows);
  const glow = new Float32Array(columns * rows);
  const centres = sample(0);
  // Shifted by half a tile, the same samples fall between the tiles, on the glow.
  const between = sample(0.49);
  const ground = levels[0][2];
  for (let i = 0; i < light.length; i++) {
    const [r, g, b] = centres.subarray(i * 4, i * 4 + 3);
    const around = between[i * 4 + 3] ? between[i * 4 + 2] : ground;
    glow[i] = clamp((around - ground) / (levels[2][2] - ground));
    if (b - around < 5) continue;
    const distance = levels.map(level => Math.abs(level[0] - r) + Math.abs(level[1] - g) + Math.abs(level[2] - b));
    light[i] = Math.max(1, distance.indexOf(Math.min(...distance))) / TOP;
  }
  return { light, glow };
}

export interface Ground {
  resize(): void;
  draw(time: number): void;
}

export async function createGround(canvas: HTMLCanvasElement, stillUrl: string): Promise<Ground | null> {
  const context = canvas.getContext('2d');
  const glowCanvas = document.createElement('canvas');
  const glow = glowCanvas.getContext('2d');
  if (!context || !glow) return null;
  const picture = new Image();
  picture.src = stillUrl;
  try {
    await picture.decode();
  } catch {
    return null;
  }

  // The levels are stylesheet roles; let the browser resolve them to plain colours.
  const probe = document.createElement('i');
  probe.hidden = true;
  canvas.after(probe);
  const inks = SIZES.map((_, level) => {
    probe.style.color = 'var(--film-level-' + level + ')';
    return getComputedStyle(probe).color;
  });
  probe.remove();
  const levels = inks.map(channels);
  const still = readStill(picture, levels);

  let columns = 0;
  let rows = 0;
  let scale = 1;
  /** Where the grid starts, so its tiles sit on the centred still's tiles. */
  let origin = { x: 0, y: 0, column: 0, row: 0 };
  let points: Point[] = [];
  /** How much light each tile may carry, so the headline and the ruler stay readable. */
  let mask = new Float32Array(0);
  let image = glow.createImageData(1, 1);
  let last = -1;

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    scale = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const left = Math.round((width - STILL.columns * TILE) / 2);
    const top = Math.round((height - STILL.rows * TILE) / 2);
    const column = Math.floor(-left / TILE);
    const row = Math.floor(-top / TILE);
    origin = { x: left + column * TILE, y: top + row * TILE, column, row };
    columns = Math.ceil((width - origin.x) / TILE);
    rows = Math.ceil((height - origin.y) / TILE);
    glowCanvas.width = columns;
    glowCanvas.height = rows;
    image = glow.createImageData(columns, rows);
    const portrait = width < height;
    const box = portrait ? { left: 0.08, top: 0.06, width: 0.84, height: 0.36 } : { left: 0.6, top: 0.12, width: 0.35, height: 0.54 };
    const ratio = (box.width * width) / (box.height * height);
    points = [];
    mask = new Float32Array(columns * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) {
        const x = (origin.x + (c + 0.5) * TILE) / width;
        const y = (origin.y + (r + 0.5) * TILE) / height;
        points.push({ x, y, u: (x - box.left) / box.width, v: (y - box.top) / box.height, ratio });
        const copy = portrait ? smooth(0.4, 0.52, y) : smooth(0.16, 0.3, y) * (1 - smooth(0.46, 0.66, x));
        mask[r * columns + c] = (1 - 0.9 * copy) * (1 - 0.96 * smooth(0.74, 0.88, y));
      }
    }
    last = -1;
  };

  /** A map of the still at a film time. At the rest frame the shift is zero, so every tile is the approved one. */
  const drift = (map: Float32Array, column: number, row: number, time: number) => {
    const y = origin.row + row;
    if (y < 0 || y >= STILL.rows) return 0;
    const sway = Math.sin(y * 0.14 + time) - Math.sin(y * 0.14 + REST_SECONDS);
    const x = origin.column + column - (time - REST_SECONDS) * DRIFT - 1.2 * sway;
    const from = Math.floor(x);
    const pick = (at: number) => at < 0 || at >= STILL.columns ? 0 : map[y * STILL.columns + at];
    return pick(from) + (pick(from + 1) - pick(from)) * (x - from);
  };

  const draw = (time: number) => {
    if (!columns || time === last) return;
    last = time;
    const index = activeChapter(starts, time);
    const mix = index === 0 ? 1 : smooth(0, DISSOLVE, time - starts[index]);
    const parts = [{ chapter: index, progress: chapterProgress(index, time), share: mix }];
    if (mix < 1) parts.push({ chapter: index - 1, progress: 1, share: 1 - mix });
    const paths = SIZES.map(() => new Path2D());
    const data = image.data;

    for (let i = 0; i < points.length; i++) {
      const row = Math.floor(i / columns);
      const column = i - row * columns;
      let light = 0;
      let haze = 0;
      for (const { chapter, progress, share } of parts) {
        const field = fields[chapter];
        if (field) {
          const value = clamp(field(points[i], progress, time)) * mask[i] * share;
          light += value;
          haze += value * 0.43;
        } else {
          light += drift(still.light, column, row, time) * share;
          haze += drift(still.glow, column, row, time) * share;
        }
      }
      const level = Math.min(TOP, Math.floor(light * TOP + BAYER[(row & 3) * 4 + (column & 3)]));
      data[i * 4] = levels[2][0];
      data[i * 4 + 1] = levels[2][1];
      data[i * 4 + 2] = levels[2][2];
      data[i * 4 + 3] = haze * 255;
      if (level > 0) {
        const inset = (TILE - SIZES[level]) / 2;
        paths[level].rect(origin.x + column * TILE + inset, origin.y + row * TILE + inset, SIZES[level], SIZES[level]);
      }
    }

    glow.putImageData(image, 0, 0);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.scale(scale, scale);
    context.imageSmoothingEnabled = true;
    context.drawImage(glowCanvas, origin.x, origin.y, columns * TILE, rows * TILE);
    for (let level = 1; level < SIZES.length; level++) {
      context.fillStyle = inks[level];
      context.fill(paths[level]);
    }
  };

  return { resize, draw };
}
