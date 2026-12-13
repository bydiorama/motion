import { clamp } from './position';
import { beat } from './opening';

/** A travelling crest with a dark trough behind it. The two sides of a fold run at
 * different speeds. All positions are in the artwork's fixed lattice, never screen pixels. */
function ripple(phase: number) {
  const x = .5 + .5 * Math.cos(phase);
  const y = 1 - x;
  return x * x * x * x - .72 * y * y * y;
}

interface Cell { pixel: number; phase: number; depth: number; energy: number }

/** Sample one pixel per cell in the original PNG. Only the ink moves, leaving the
 * gaps and underlying glow untouched. The still is always present, including on first paint. */
function read(img: HTMLImageElement, index: number, canvas: HTMLCanvasElement) {
  const { naturalWidth: width, naturalHeight: height } = img;
  const phone = width === 366;
  const pitch = phone ? 5 : 8;
  const columns = Math.ceil(width / pitch);
  const rows = Math.ceil(height / pitch);
  const sample = document.createElement('canvas');
  sample.width = columns;
  sample.height = rows;
  const ctx = sample.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  canvas.width = columns;
  canvas.height = rows;
  canvas.style.width = 100 * columns * pitch / width + '%';
  canvas.style.height = 100 * rows * pitch / height + '%';
  canvas.style.maskSize = `${100 / columns}% ${100 / rows}%`;
  // Repeat a single, transparent-edged tile across the same lattice as the PNG.
  const tile = document.createElement('canvas');
  tile.width = tile.height = pitch;
  tile.getContext('2d')!.fillRect(0, 0, pitch - 1, pitch - 1);
  canvas.style.maskImage = `url(${tile.toDataURL()})`;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, width / pitch, height / pitch);
  const pixels = ctx.getImageData(0, 0, columns, rows).data;
  const cells: Cell[] = [];
  for (let i = 0; i < columns * rows; i++) {
    const blue = pixels[i * 4 + 2];
    if (blue < 60) continue;
    const x = i % columns;
    const y = Math.floor(i / columns);
    const u = x / columns;
    const v = y / rows;
    const quiet = index ? 1 : phone ? 1 - beat(v, .34, .48) : beat(u, .39, .59);
    if (!quiet) continue;
    // The opening folds around the hollow on the right. The later fields open
    // around the centred title. Bend the wavefronts along those same contours.
    const dx = u - (index ? .5 : phone ? .58 : .77);
    const dy = (v - (index ? .47 : phone ? .13 : .4)) * height / width;
    const radius = Math.hypot(dx, dy);
    const phase = 29 * radius + 8 * dx - 10 * dy + 1.6 * Math.sin(12 * dx + 5 * dy);
    const depth = 1.5 * Math.sin(16 * dy - 7 * dx) + 2 * radius;
    cells.push({ pixel: 4 * i, phase, depth, energy: quiet * clamp((blue - 52) / 118) });
  }
  if (!cells.length) return;
  const map = ctx.createImageData(columns, rows);
  return (target: CanvasRenderingContext2D, seconds: number, strength: number) => {
    // Animate one RGBA sample per occupied cell, leaving the full-size PNG intact.
    const { data } = map;
    for (const { pixel, phase, depth, energy } of cells) {
      const front = ripple(phase - seconds * 2.45 + .85 * Math.sin(depth + seconds * 1.14));
      const light = (front + .32 * ripple(depth * 2 + phase * .55 + seconds * 1.6)) * energy * strength;
      data[pixel] = light > 0 ? 193 : 11;
      data[pixel + 1] = light > 0 ? 217 : 16;
      data[pixel + 2] = light > 0 ? 255 : 48;
      data[pixel + 3] = 116 * Math.abs(light);
    }
    target.putImageData(map, 0, 0);
  };
}

export function matrixLayer(picture: HTMLElement, index: number) {
  const image = picture.querySelector('img')!;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  let apply: ReturnType<typeof read>;
  let source = '';
  let last = -Infinity;
  const paint = (seconds: number, strength: number) => {
    if (!ctx || !image.complete || !image.naturalWidth) return;
    if (source !== image.currentSrc) {
      source = image.currentSrc;
      try { apply = read(image, index, canvas); } catch { apply = undefined; }
      if (!apply) return;
      picture.append(canvas);
      last = -Infinity;
    }
    const frame = Math.round(seconds * 30);
    if (!apply || (frame === last && strength > 0)) return;
    last = strength ? frame : -Infinity;
    if (strength) apply(ctx, frame / 30, strength);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  return { paint, clear: () => { canvas.remove(); source = ''; } };
}

/** The idle clock becomes the scroll clock's origin on the very first input.
 * Once the film moves, every pose including its waves is fully reversible. */
export function createMatrix(pictures: HTMLElement[], toggle: HTMLButtonElement) {
  const layers = pictures.map(matrixLayer);
  let offset = 0;
  let time = 0;
  let levels: number[] = [];
  let running = false;
  let pinned = false;
  let paused = false;
  let last = 0;
  let timer = 0;
  const draw = () => {
    levels.forEach((value, i) => {
      if (!value || levels[i + 1] === 1) return;
      const gain = (1 - beat(time, 8.44, 10)) * (.88 + .25 * beat(time, 4.4, 5.8) - .36 * beat(time, 6, 7));
      layers[i].paint(offset + time, gain);
    });
  };
  const tick = () => {
    if (!running) return;
    const now = performance.now();
    offset += Math.min(80, now - last) / 1000;
    last = now;
    draw();
    timer = window.setTimeout(tick, 40);
  };
  const sync = () => {
    const on = pinned && time === 0 && !paused && !document.hidden && !document.querySelector('[data-menu][aria-expanded=true]');
    if (running === on) return;
    running = on;
    clearTimeout(timer);
    if (running) {
      last = performance.now();
      tick();
    }
  };
  toggle.addEventListener('click', () => {
    paused = !paused;
    toggle.setAttribute('aria-label', toggle.title = paused ? 'Resume grid' : 'Pause grid');
    toggle.toggleAttribute('data-paused', paused);
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  const menu = document.querySelector('[data-menu]');
  if (menu) new MutationObserver(sync).observe(menu, { attributes: true, attributeFilter: ['aria-expanded'] });
  for (const picture of pictures) picture.querySelector('img')!.addEventListener('load', () => { if (pinned) draw(); });
  return (t: number, values: number[], pin: boolean) => {
    if (pinned && !pin) layers.forEach(layer => layer.clear());
    pinned = pin;
    time = t;
    levels = values;
    sync();
    if (pin) draw();
    return offset + time;
  };
}
