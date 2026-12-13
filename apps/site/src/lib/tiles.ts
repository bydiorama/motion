import { cellPitch, lightFold, palette } from './matrix';
import { clamp } from './position';

interface Cell {
  col: number;
  row: number;
  columns: number;
  rows: number;
  u: number;
  v: number;
}

/** One sample per stationary cell. Only a stage's own clock or interaction can repaint it.
 * A negative sample punches through to a real film frame during the theme sweep. */
export function surface(stage: HTMLElement, shade: (cell: Cell, phase: number, strength: number) => number) {
  const layer = document.createElement('div');
  layer.className = 'matrix-surface';
  layer.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  layer.append(canvas);
  if (ctx) stage.append(layer);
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
    const cell = { col: 0, row: 0, columns, rows, u: 0, v: 0 };
    let i = 0;
    for (cell.row = 0; cell.row < rows; cell.row++) {
      cell.v = (cell.row + .5) / rows;
      for (cell.col = 0; cell.col < columns; cell.col++) {
        cell.u = (cell.col + .5) / columns;
        const value = shade(cell, phase, strength);
        pixels[i++] = value < 0 ? 0 : palette[Math.round(255 * clamp(value))];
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
    const w = Math.ceil(layer.clientWidth / pitch);
    const h = Math.ceil(layer.clientHeight / pitch);
    layer.style.setProperty('--pitch', pitch + 'px');
    canvas.style.width = w * pitch + 'px';
    canvas.style.height = h * pitch + 'px';
    if (frame?.width === w && frame.height === h) return;
    canvas.width = w;
    canvas.height = h;
    frame = ctx.createImageData(w, h);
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

/** Light runs through the three windows to their output, then follows the edit handle. */
export function workbench(stage: HTMLElement, index: number) {
  return surface(stage, (cell, t) => {
    const { u, v } = cell;
    const phase = t * 3.2 + index * 1.7;
    const centre = .5 + .36 * Math.sin(u * 5 + phase) + .1 * Math.sin(u * 9 - phase);
    const side = Math.abs(u - .5) * 2;
    const edge = Math.max(side, Math.abs(v - .5) * 2);
    const light = .44 + .56 * clamp(1 - Math.abs(u - 1.6 * t + .3) * 2);
    return ridge(cell, centre, 1, phase) * edge * light + .12 * edge;
  });
}
