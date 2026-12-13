/**
 * The example tune file in Direction. The page draws it at rest, the visitor can change it,
 * and the chapter's sequence moves the same values.
 */

/** The sliders' ruler: thirty ticks a second, from 0.2 s to 1.8 s. Every sixth is longer. */
export const LAST_TICK = 48;
const FRAMES = 30;
const FIRST = 6;
export const tickOf = (seconds: number) => Math.round(seconds * FRAMES) - FIRST;
export const holdAt = (tick: number) => ((tick + FIRST) / FRAMES).toFixed(2);
/** Where a tick stands in the slider's 257 by 36 drawing. */
export const tickX = (tick: number) => Number((3 + (tick * 251) / LAST_TICK).toFixed(2));
/** How a tick is drawn while the handle is at `handle`, which hides the tick under it. */
export function tickMark(tick: number, handle: number) {
  const long = tick % 6 === 0;
  const played = tick < handle;
  const [top, bottom] = played ? (long ? [9, 27] : [11, 25]) : long ? [12, 24] : [14, 22];
  const opacity = tick === handle ? 0 : played ? 0.3 + 0.7 * (tick / handle) : long ? 0.4 : 0.22;
  return { top, bottom, played, opacity: opacity.toFixed(2) };
}

/** How many values the file changes, as its foot counts them. */
export const counted = (values: number) => `${values} ${values === 1 ? 'value' : 'values'}`;

interface Hold { input: HTMLInputElement; film: number; show(tick: number): void }
export interface Tune {
  files: HTMLElement;
  /** Puts a hold's slider, value and marks at a tick. */
  hold(name: string, tick: number): void;
}

export function createTune(): Tune | null {
  const files = document.querySelector<HTMLElement>('[data-tune]');
  const count = files?.querySelector('[data-tune-count]');
  const copy = files?.querySelector<HTMLElement>('[data-copy]');
  const tuned = files?.querySelector<HTMLElement>('[data-tuned]');
  if (!files || !count || !copy || !tuned) return null;
  const tunedText = tuned.querySelector('[data-tuned-text]')!;
  const schemes = [...files.querySelectorAll<HTMLInputElement>('input[type=radio]')];
  const holds = new Map<string, Hold>();

  /** The file lists only what differs from the film. */
  const write = () => {
    const example = JSON.parse(copy.dataset.copy!);
    const scheme = schemes.find(({ checked }) => checked)!.value;
    const accent = scheme === 'light' ? '#2440F0' : files.dataset.accent!;
    files.querySelector<HTMLElement>('.swatch-demo')!.style.backgroundColor = accent;
    files.querySelector('.accent-chip code')!.textContent = accent;
    const changed = [...holds].filter(([, { input, film }]) => Number(input.value) !== film);
    example.set = {
      ...Object.fromEntries(changed.map(([name, { input }]) => [`scenes.${name}.hold`, Number(holdAt(Number(input.value)))])),
      ...(scheme !== files.dataset.scheme ? { 'theme.scheme': scheme, 'theme.accent': accent } : {}),
    };
    copy.dataset.copy = JSON.stringify(example, null, 2);
    count.textContent = counted(Object.keys(example.set).length);
  };

  for (const row of files.querySelectorAll<HTMLElement>('[data-hold]')) {
    const name = row.dataset.hold!;
    const input = row.querySelector('input')!;
    const film = Number(input.dataset.film);
    const ticks = [...row.querySelectorAll<SVGLineElement>('[data-tick]')];
    const handle = row.querySelector<SVGLineElement>('[data-handle]')!;
    const value = row.querySelector('[data-value]')!;
    const was = row.querySelector<HTMLElement>('[data-was]')!;
    let shown = Number(input.value);
    const show = (tick: number) => {
      input.value = String(tick);
      if (tick === shown) return;
      shown = tick;
      ticks.forEach((line, i) => {
        const { top, bottom, played, opacity } = tickMark(i, tick);
        line.setAttribute('y1', String(top));
        line.setAttribute('y2', String(bottom));
        line.setAttribute('opacity', opacity);
        line.classList.toggle('tune-slider__played', played);
      });
      const x = String(tickX(tick));
      handle.setAttribute('x1', x);
      handle.setAttribute('x2', x);
      const changed = tick !== film;
      row.classList.toggle('tune__changed', changed);
      was.hidden = !changed;
      value.textContent = `${holdAt(tick)} s`;
      input.setAttribute('aria-valuetext', `${holdAt(tick)} seconds`);
      if (name === tuned.dataset.tuned) {
        tuned.classList.toggle('code-row--tuned', changed);
        tunedText.textContent = changed ? `tuned to ${holdAt(tick)} s` : '';
      }
      write();
    };
    holds.set(name, { input, film, show });
    input.disabled = false;
    input.addEventListener('input', () => show(Number(input.value)));
  }
  for (const scheme of schemes) {
    scheme.disabled = false;
    scheme.addEventListener('change', write);
  }
  return { files, hold: (name, tick) => holds.get(name)?.show(tick) };
}
