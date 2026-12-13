import { cellPitch, lightFold, palette } from './matrix';
import { clamp } from './position';

export interface Cell {
  col: number;
  row: number;
  columns: number;
  /** Visible width in cells. The last canvas sample can be partly clipped. */
  span: number;
  rows: number;
  /** Position within the visible stage, then within the uncropped composition. */
  x: number;
  y: number;
  u: number;
  v: number;
}

interface Composition {
  colors: Uint32Array;
  aspect: number;
  position?: 'top' | 'start' | 'bottom';
}

/** One sample per stationary cell. Only a stage's own clock or interaction can repaint it.
 * A negative sample punches through to a real film frame during the theme sweep. */
export function surface(stage: HTMLElement, shade: (cell: Cell, phase: number, strength: number) => number, art?: Composition) {
  const layer = document.createElement('div');
  layer.className = 'matrix-surface';
  layer.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  layer.append(canvas);
  if (ctx) stage.append(layer);
  const colors = art?.colors ?? palette;
  let span = 0, sx = 1, sy = 1, left = 0, top = 0;
  let frame: ImageData | undefined;
  let phase = 1;
  let strength = 1;
  function paint(time: number, amount = 1, force = false) {
    if (!force && phase === time && strength === amount) return;
    phase = time;
    strength = amount;
    if (!frame || !ctx) return;
    const { width: columns, height: rows, data } = frame;
    const pixels = new Uint32Array(data.buffer);
    const cell = { col: 0, row: 0, columns, span, rows, x: 0, y: 0, u: 0, v: 0 };
    let i = 0;
    for (cell.row = 0; cell.row < rows; cell.row++) {
      cell.y = (cell.row + .5) / rows;
      cell.v = top + sy * cell.y;
      for (cell.col = 0; cell.col < columns; cell.col++) {
        cell.x = (cell.col + .5) / columns;
        cell.u = left + sx * cell.x;
        const value = shade(cell, phase, strength);
        pixels[i++] = value < 0 ? 0 : colors[Math.round(255 * clamp(value))];
      }
    }
    ctx.putImageData(frame, 0, 0);
  }
  // Use the same height as the opening, including its allowance for the header.
  const opening = document.querySelector<HTMLElement>('.intro-field');
  const phone = matchMedia('(max-width: 800px)');
  const measure = () => {
    if (!ctx || !layer.clientWidth) return;
    const pitch = cellPitch(opening?.clientHeight || innerHeight, phone.matches);
    span = layer.clientWidth / pitch;
    const w = Math.ceil(span);
    const h = Math.ceil(layer.clientHeight / pitch);
    layer.style.setProperty('--pitch', pitch + 'px');
    canvas.style.width = w * pitch + 'px';
    canvas.style.height = h * pitch + 'px';
    if (art) {
      // Cover the stage, keeping the closing arc bottom-aligned at its original minimum width.
      const bottom = art.position === 'bottom';
      const start = art.position === 'start' && !phone.matches;
      const width = Math.max(layer.clientWidth, layer.clientHeight * art.aspect, bottom ? (phone.matches ? 880 : 1440) : 0);
      sx = w * pitch / width;
      sy = h * pitch * art.aspect / width;
      left = start ? 0 : (1 - layer.clientWidth / width) / 2;
      top = (1 - layer.clientHeight * art.aspect / width) * (bottom ? 1 : start || art.position === 'top' ? 0 : .5);
    }
    if (frame?.width !== w || frame.height !== h) {
      canvas.width = w;
      canvas.height = h;
      frame = ctx.createImageData(w, h);
    } else if (!art) return;
    paint(phase, strength, true);
  };
  const observer = new ResizeObserver(measure);
  observer.observe(layer);
  if (opening) observer.observe(opening);
  phone.addEventListener('change', measure);
  return { layer, paint };
}

/** A strip cut from the same material as the opening ribbon. */
export function ridge(cell: Cell, centre: number, spread: number, phase: number) {
  const d = (cell.v - centre) / spread;
  if (Math.abs(d) > 1) return 0;
  const x = cell.u * 3, y = cell.v * 2;
  return lightFold(x, y, d, phase, cell.row, cell.col,
    Math.sin(4 * x + 2 * y - phase * 1.6), Math.cos(4 * y - 2 * x + phase * .94));
}
