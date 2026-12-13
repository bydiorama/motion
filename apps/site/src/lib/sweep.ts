import { bandCentre, SLOPE, threshold, tileLevel } from './band';
import { duration, ease, reduced } from './motion';
import { ridge, surface } from './tiles';

/** The incoming CLI frame is clipped at the travelling seam. Only the narrow crest
 * is procedural. Never read or recolour pixels belonging to the film. */
export function createThemeSweep(image: HTMLImageElement, start: string) {
  const stage = image.parentElement!;
  const band = surface(stage, (cell, t) => {
    const { col, row, columns, rows, u, v } = cell;
    const edge = bandCentre(t, columns, rows) - SLOPE * (row - rows / 2);
    const distance = col - edge;
    if (Math.abs(distance) > 15) return -1;
    const level = tileLevel(distance + 2 * Math.sin(9 * v + 5 * t), threshold(col, row));
    if (!level) return -1;
    return .1 * level + .65 * ridge(cell, .5 + .32 * Math.sin(7 * u + 6 * t), .96, t * 5);
  });
  const seam = band.layer;
  seam.hidden = true;
  const layers: HTMLImageElement[] = [];
  let frame = 0;
  let clock: Animation | undefined;
  let request = 0;
  let chosen = start;
  const load = async (source: string) => {
    const still = new Image();
    still.src = source;
    await still.decode();
    return still;
  };
  const show = (source: string) => {
    if (image.getAttribute('src') !== source) image.src = source;
    seam.hidden = true;
    layers.splice(0).forEach(layer => layer.remove());
    cancelAnimationFrame(frame);
    clock?.cancel();
    clock = undefined;
  };
  const add = (picture: HTMLImageElement) => {
    picture.alt = '';
    picture.className = 'theme-preview__next';
    seam.before(picture);
    layers.push(picture);
  };
  const draw = (t: number) => {
    seam.hidden = false;
    const { width, height } = seam.querySelector('canvas')!;
    const mid = bandCentre(t, width, height) * 100 / width;
    const slope = SLOPE * 50 * height / width;
    layers.at(-1)!.style.clipPath = `polygon(${mid + slope}% 0, 100% 0, 100% 100%, ${mid - slope}% 100%)`;
    band.paint(t);
  };
  const step = () => {
    if (!clock || clock.playState === 'finished') return show(chosen);
    draw(clock.effect?.getComputedTiming().progress ?? 0);
    frame = requestAnimationFrame(step);
  };
  const sweep = async (source: string) => {
    const id = ++request;
    const picture = await load(source).catch(() => null);
    if (id !== request || !picture) return;
    chosen = source;
    if (reduced.matches || document.hidden) return show(source);
    // Keep an interrupted cut in place until the next one has covered it.
    cancelAnimationFrame(frame);
    clock?.cancel();
    add(picture);
    clock = seam.animate([], { duration: 3 * duration('enter'), easing: ease('default'), fill: 'forwards' });
    step();
  };
  const hold = (from: string, to: string, t: number) => {
    if (t <= 0 || t >= 1) return show(t <= 0 ? from : to);
    if (!layers.length) add(Object.assign(new Image(), { src: to }));
    draw(t);
  };
  const stop = () => { if (clock) show(chosen); };
  document.addEventListener('visibilitychange', stop);
  reduced.addEventListener('change', stop);
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) stop(); }).observe(stage);
  return { sweep, hold, prepare: (...sources: string[]) => Promise.all(sources.map(load)).then(() => {}) };
}
