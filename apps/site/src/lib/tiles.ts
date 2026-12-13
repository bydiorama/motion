import { threshold } from './band.ts';
import { clamp } from './position.ts';

/**
 * Redraws one of the approved stills from its own tiles, so a chapter's ground can play up to
 * the still and end on it exactly. The canvas lies over the still only while something moves.
 */

/** The stills share one grid: a cell is 10 CSS px, drawn at twice that. */
const CELL = 10;
const DENSITY = 2;
/** Tile edge per level in CSS px. Level 0 is bare ground. */
const SIZES = [0, 3, 5, 6, 7, 8, 8, 9];
export const TOP_LEVEL = SIZES.length - 1;

export interface Still { width: number; height: number; columns: number; rows: number; levels: Uint8Array; inks: string[]; glow: HTMLCanvasElement; ground: string }

/** A value for each tile: its level, 0 to 7. Values between two levels are dithered. */
export type Light = (column: number, row: number, level: number) => number;

/** The still's level at a cell, or 0 outside it. */
export const levelAt = ({ columns, rows, levels }: Pick<Still, 'columns' | 'rows' | 'levels'>, column: number, row: number) =>
  column < 0 || row < 0 || column >= columns || row >= rows ? 0 : levels[row * columns + column];

async function read(url: string, ground: string, skip: number): Promise<Still | null> {
  const picture = new Image();
  picture.src = url;
  await picture.decode();
  const { naturalWidth: width } = picture;
  const top = skip * CELL * DENSITY;
  const height = picture.naturalHeight - top;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(picture, 0, -top);
  const { data } = context.getImageData(0, 0, width, height);
  // The reading and the sorting are two short tasks, so a scroll can go on between them.
  await new Promise(resolve => setTimeout(resolve));
  const step = CELL * DENSITY;
  const columns = Math.ceil(width / step);
  const rows = Math.ceil(height / step);
  // Brave flips the lowest bit of some channels against fingerprinting, so that bit is ignored.
  const pixel = (x: number, y: number) => {
    const i = (Math.min(y, height - 1) * width + Math.min(x, width - 1)) * 4;
    return ((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]) & 0xfefefe;
  };

  // A tile is a run of one colour, centred in its cell. Its width gives its level; the two
  // levels that share a width differ in how light they are.
  const centres = new Uint32Array(columns * rows);
  const widths = new Map<number, Map<number, number>>();
  const reach = step / 2;
  for (let i = 0; i < centres.length; i++) {
    const x = (i % columns) * step + reach;
    const y = Math.floor(i / columns) * step + reach;
    const colour = pixel(x, y);
    const run = (dx: number, dy: number) => {
      let length = 0;
      while (length < reach && pixel(x + dx * (length + 1), y + dy * (length + 1)) === colour) length++;
      return length;
    };
    const [left, right, up, down] = [run(-1, 0), run(1, 0), run(0, -1), run(0, 1)];
    const size = left + right + 1;
    // Anything that is not a square in the middle of its cell is a band of the glow.
    if (Math.abs(left - right) > 2 || left === reach || Math.abs(up + down + 1 - size) > 1) continue;
    centres[i] = colour;
    const seen = widths.get(size) ?? new Map<number, number>();
    widths.set(size, seen.set(colour, (seen.get(colour) ?? 0) + 1));
  }
  const brightness = (colour: number) => (colour >> 16) + ((colour >> 8) & 255) + (colour & 255);
  const common = (size: number, count: number) => [...(widths.get(size * DENSITY) ?? [])].sort((a, b) => b[1] - a[1]).slice(0, count).map(([colour]) => colour).sort((a, b) => brightness(a) - brightness(b));
  const found = [0, ...[3, 5, 6, 7].map(size => common(size, 1)[0]), ...[0, 1].map(i => common(8, 2)[i]), common(9, 1)[0]];
  const palette: number[] = [];
  found.forEach((colour, level) => { palette[level] = colour ?? palette[level - 1] ?? 0; });

  const levelOf = new Map(palette.map((colour, level) => [colour, level] as const).reverse());
  levelOf.delete(0);
  const levels = Uint8Array.from(centres, colour => levelOf.get(colour) ?? 0);
  // A browser that hides canvas pixels altogether leaves no tiles to move: the stage stays at rest.
  if (levels.filter(Boolean).length < levels.length / 10) return null;

  // Between the tiles there is only glow: one sample a cell, drawn back smoothly.
  const glow = document.createElement('canvas');
  glow.width = columns;
  glow.height = rows;
  const soft = glow.getContext('2d')!;
  const image = soft.createImageData(columns, rows);
  for (let i = 0; i < levels.length; i++) {
    const colour = pixel((i % columns) * step, Math.floor(i / columns) * step);
    image.data.set([colour >> 16, (colour >> 8) & 255, colour & 255, 255], i * 4);
  }
  soft.putImageData(image, 0, 0);
  return { width: width / DENSITY, height: height / DENSITY, columns, rows, levels, inks: palette.map(colour => '#' + colour.toString(16).padStart(6, '0')), glow, ground };
}

export interface Tiles {
  readonly still: Still | null;
  readonly canvas: HTMLCanvasElement;
  load(): Promise<void>;
  /**
   * Draws every tile at the level `light` gives it, over the still's glow at `haze` (0–1).
   * `between` two columns, only those are drawn again.
   */
  draw(light: Light, haze?: number, between?: readonly [from: number, to: number]): void;
  /** Uncovers the still. */
  hide(): void;
}

/**
 * A canvas over a stage's still. The stylesheet fits it to the stage as the still is fitted.
 * `skip` leaves out that many rows at the top, where the still has nothing that moves.
 */
export function createTiles(stage: HTMLElement, url: string, ground = getComputedStyle(stage).backgroundColor, skip = 0): Tiles {
  const canvas = document.createElement('canvas');
  canvas.className = 'stage-tiles';
  canvas.hidden = true;
  canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);
  const context = canvas.getContext('2d');
  let still: Still | null = null;
  let loading: Promise<void> | null = null;
  let scale = 1;

  return {
    get still() { return still; },
    canvas,
    load: () => loading ??= read(url, ground, skip).then(result => {
      still = result;
      if (!result) return;
      scale = Math.min(DENSITY, devicePixelRatio || 1);
      canvas.width = Math.round(result.width * scale);
      canvas.height = Math.round(result.height * scale);
    }, () => {}),
    draw(light, haze = 1, between) {
      if (!still || !context) return;
      const { columns, rows, levels, inks, glow } = still;
      const from = Math.max(0, Math.floor(between?.[0] ?? 0));
      const to = Math.min(columns, Math.ceil(between?.[1] ?? columns));
      if (to <= from) return;
      const paths = SIZES.map(() => new Path2D());
      for (let row = 0; row < rows; row++) for (let column = from; column < to; column++) {
        const value = clamp(light(column, row, levels[row * columns + column]), 0, TOP_LEVEL);
        const level = Math.min(TOP_LEVEL, Math.floor(value + threshold(column, row)));
        if (!level) continue;
        const gap = (CELL - SIZES[level]) / 2;
        paths[level].rect(column * CELL + gap, row * CELL + gap, SIZES[level], SIZES[level]);
      }
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.save();
      context.beginPath();
      context.rect(from * CELL, 0, (to - from) * CELL, rows * CELL);
      context.clip();
      context.fillStyle = still.ground;
      context.fillRect(0, 0, columns * CELL, rows * CELL);
      context.globalAlpha = clamp(haze);
      context.drawImage(glow, 0, 0, columns * CELL, rows * CELL);
      context.restore();
      for (let level = 1; level < SIZES.length; level++) {
        context.fillStyle = inks[level];
        context.fill(paths[level]);
      }
      canvas.hidden = false;
    },
    hide() { canvas.hidden = true; },
  };
}
