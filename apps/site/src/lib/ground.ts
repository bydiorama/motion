import { chapterProgress, chapters, REST_SECONDS } from './opening.ts';
import { activeChapter, clamp } from './position.ts';

/**
 * The opening's pixel ground: a brightness field, ordered-dithered into the periwinkle levels of
 * the approved stills on a 10px grid. Every frame comes from its time alone, so scrubbing back
 * redraws exactly what was there. The first chapter is the approved still itself, read tile by
 * tile, so the rest frame matches it. The later chapters draw inside one box, clear of the copy.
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
/** Clear space between the copy and the art, in CSS px. */
const CLEARANCE = 48;
const starts = chapters.map(({ start }) => start);

const smooth = (from: number, to: number, value: number) => {
  const k = clamp((value - from) / (to - from));
  return k * k * (3 - 2 * k);
};
const bump = (value: number, width: number) => Math.exp(-(value * value) / (width * width));
/** A fixed pseudo-random value (0–1) for a cell. */
const grain = (a: number, b: number) => {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

/** The art box, in tiles. */
interface Box { columns: number; rows: number }
/** Brightness at a tile of the art box, for chapter progress `p` and film time `t`. */
type Field = (column: number, row: number, box: Box, p: number, t: number) => number;

/** Three lines uncovered by retracting blocks. */
const blocks: Field = (column, row, box, p) => {
  const line = Math.floor(box.rows / 3);
  const index = Math.floor(row / line);
  if (index > 2 || row % line >= Math.round(line * 0.72)) return 0;
  const edge = (-0.1 + 1.15 * smooth(0.1 + index * 0.16, 0.66 + index * 0.16, p)) * box.columns;
  const across = column / box.columns;
  if (column < edge) return across < [0.94, 0.7, 0.82][index] ? 0.3 : 0;
  return 0.34 + 0.2 * across + 0.6 * bump((column - edge) / box.columns, 0.07);
};

/** Columns of tiles on a drum: each rolls at its own speed, then settles. No digits. */
const numbers: Field = (column, row, box, p) => {
  const pitch = 7;
  const reels = Math.floor((box.columns + 1) / pitch);
  const inset = Math.floor((box.columns - reels * pitch + 1) / 2);
  const reel = Math.floor((column - inset) / pitch);
  if (column < inset || reel >= reels || (column - inset) % pitch === pitch - 1) return 0;
  const travel = Math.round((9 + reel * 4) * 5 * smooth(0, 0.6 + (0.4 * reel) / reels, p));
  const at = row + travel;
  if (at % 5 === 4) return 0;
  const turn = (row + 0.5) / box.rows * 2 - 1;
  return (0.22 + 0.78 * grain(reel, Math.floor(at / 5))) * (1 - turn * turn) ** 0.8;
};

/** A circle morphs to a square while a ring leaves it. */
const shapes: Field = (column, row, box, p) => {
  const reach = Math.min(box.columns, box.rows) / 2;
  const dx = Math.abs(column + 0.5 - box.columns / 2) / reach;
  const dy = Math.abs(row + 0.5 - box.rows / 2) / reach;
  const power = 2 + 8 * smooth(0.25, 0.75, p);
  const body = ((dx ** power + dy ** power) ** (1 / power)) / (0.46 + 0.2 * p);
  const ring = bump(Math.hypot(dx, dy) - 0.6 - 0.32 * p, 0.07) * (1 - 0.8 * p);
  return Math.max(body < 1 ? 0.3 + 0.7 * body ** 3 : 0, ring);
};

/** A window opens and its lines write on. */
const panel: Field = (column, row, box, p) => {
  const height = Math.max(8, Math.round(box.rows * (0.24 + 0.76 * smooth(0, 0.3, p))));
  if (row >= height) return 0;
  if (column === 0 || row === 0 || column === box.columns - 1 || row === height - 1) return 0.74;
  const bar = Math.max(3, Math.round(box.rows * 0.11));
  if (row <= bar) return row === bar ? 0.5 : 0.3;
  const line = Math.max(4, Math.round((box.rows - bar) / 4.6));
  const index = Math.floor((row - bar - 2) / line);
  const within = (row - bar - 2) - index * line;
  if (row < bar + 2 || index > 3 || within >= line / 2 || row > height - 3) return 0.1;
  const end = 3 + (box.columns - 6) * [1, 0.66, 0.84, 0.5][index] * smooth(0.2 + index * 0.13, 0.5 + index * 0.13, p);
  return column >= 3 && column < end ? 0.46 + 0.5 * bump(column - end, 3) : 0.1;
};

/** The frame narrows to a 16:9 card, crossed by the still's slanted light. */
const ending: Field = (column, row, box, p, t) => {
  const height = Math.round(box.rows + (box.columns * 9 / 16 - box.rows) * smooth(0, 0.45, p));
  const top = Math.floor((box.rows - height) / 2);
  const y = row - top;
  if (y < 0 || y >= height) return 0;
  if (column === 0 || y === 0 || column === box.columns - 1 || y === height - 1) return 0.74;
  const lit = smooth(0.1, 0.8, p);
  const slant = column / box.columns + (0.16 * y) / height;
  const streak = (at: number, reach: number) => {
    const gap = slant - at - 0.02 * Math.sin(y * 0.5 + t * 2);
    return gap < 0 ? bump(gap, 0.03) : Math.exp(-gap / reach);
  };
  return 0.1 + lit * Math.max(0.85 * streak(0.32, 0.12), streak(0.86, 0.16));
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

/** Where the copy is on the frame, in CSS px: the art stays right of it, or above it on a tall frame. */
export interface Copy { right: number; top: number; inset: number }

export interface Ground {
  resize(copy: Copy): void;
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
  let box = { left: 0, top: 0, columns: 0, rows: 0 };
  let image = glow.createImageData(1, 1);
  let last = -1;

  const resize = (copy: Copy) => {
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

    // Whole tiles only, so every edge of a shape lands on the grid.
    const tall = width < height;
    const from = { x: tall ? copy.inset : copy.right + CLEARANCE, y: tall ? copy.inset : height * 0.12 };
    const size = { x: width - copy.inset - from.x, y: tall ? copy.top - CLEARANCE - from.y : height * 0.54 };
    box.left = Math.ceil((from.x - origin.x) / TILE);
    box.columns = Math.max(0, Math.floor((from.x + size.x - origin.x) / TILE) - box.left);
    box.rows = Math.max(0, Math.min(Math.floor(size.y / TILE), Math.round(box.columns * 1.1)));
    box.top = Math.round((from.y + size.y / 2 - origin.y) / TILE - box.rows / 2);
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

    for (let i = 0; i < columns * rows; i++) {
      const row = Math.floor(i / columns);
      const column = i - row * columns;
      const x = column - box.left;
      const y = row - box.top;
      const inside = x >= 0 && x < box.columns && y >= 0 && y < box.rows;
      let light = 0;
      let haze = 0;
      for (const { chapter, progress, share } of parts) {
        const field = fields[chapter];
        if (!field) {
          light += drift(still.light, column, row, time) * share;
          haze += drift(still.glow, column, row, time) * share;
        } else if (inside) {
          const value = clamp(field(x, y, box, progress, time)) * share;
          light += value;
          haze += value * 0.43;
        }
      }
      const level = Math.min(TOP, Math.floor(light * TOP + BAYER[(row & 3) * 4 + (column & 3)]));
      data[i * 4] = levels[2][0];
      data[i * 4 + 1] = levels[2][1];
      data[i * 4 + 2] = levels[2][2];
      data[i * 4 + 3] = haze * 255;
      if (level > 0) {
        const gap = (TILE - SIZES[level]) / 2;
        paths[level].rect(origin.x + column * TILE + gap, origin.y + row * TILE + gap, SIZES[level], SIZES[level]);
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
