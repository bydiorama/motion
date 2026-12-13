/**
 * The film rail. A card's clip plays over its still, and the starter card plays the library's own
 * film files in their thumbnails. All of them go through the page's player, one at a time.
 */
import { loadFilm, mountFilm, type FilmName, type Mounted } from './film';
import { reduced } from './motion';
import type { StageSequence } from './player';
import { clamp } from './position';

export interface Rail {
  root: HTMLElement;
  cards: readonly HTMLElement[];
  /** The card at the rail's leading edge. */
  current(): number;
  /** Calls back once the rail has come to rest on another card. */
  onSettle(callback: (card: number) => void): void;
}
/** What the rail asks of the player. */
export interface Stagehand {
  ask(sequence: StageSequence): boolean;
  drop(sequence: StageSequence): void;
  plays(sequence: StageSequence): boolean;
}

interface Clip extends StageSequence {
  ready(): boolean;
  clock: NonNullable<StageSequence['clock']>;
  load(): Promise<void>;
}

/** A silent clip over its card's still. The still shows until the clip has drawn a frame. */
function clip(frame: HTMLElement): Clip {
  const video = document.createElement('video');
  video.className = 'rail__clip';
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.hidden = true;
  video.tabIndex = -1;
  video.setAttribute('aria-hidden', 'true');
  const bar = document.createElement('span');
  bar.className = 'rail__bar';
  bar.hidden = true;
  frame.querySelector('img')!.after(video, bar);
  const still = () => { video.hidden = bar.hidden = true; };
  let loading: Promise<void> | null = null;
  let failed = false;
  return {
    stage: frame, controls: null, manual: true,
    name: frame.dataset.title!,
    get length() { return video.duration || 1; },
    load: () => loading ??= new Promise(resolve => {
      video.addEventListener('loadedmetadata', () => resolve(), { once: true });
      video.addEventListener('error', () => { failed = true; resolve(); }, { once: true });
      video.src = frame.dataset.clip!;
    }),
    ready: () => video.readyState > 0 && !failed,
    clock: {
      run(on) {
        if (!on) return video.pause();
        // Where the browser will not play it, the still stands.
        video.play().catch((error: Error) => { failed = error.name !== 'AbortError'; });
      },
      now: () => failed || video.ended ? Infinity : video.currentTime,
    },
    seek(time) {
      if (time <= 0) {
        if (video.currentTime) video.currentTime = 0;
        return still();
      }
      if (failed) return still();
      video.hidden = bar.hidden = video.readyState < 2;
      bar.style.transform = `scaleX(${clamp(time / this.length).toFixed(4)})`;
    },
    rest() {
      still();
      video.pause();
      if (video.currentTime) video.currentTime = 0;
    },
  };
}

export function films(rail: Rail, stagehand: Stagehand): StageSequence[] {
  const clips = [...rail.root.querySelectorAll<HTMLElement>('[data-clip]')].map(clip);
  const starter = rail.root.querySelector<HTMLElement>('[data-starter]')!;

  /* The section arrives: the card in front plays once. */
  let front = clips[0];
  const inFront = () => clips[rail.current()];
  const arrival: StageSequence = {
    stage: clips[0].stage, controls: null, anytime: true,
    name: () => front.name as string,
    get length() { return front.length; },
    prepare: () => inFront()?.load(),
    ready: () => inFront()?.ready() ?? false,
    clock: { run: on => front.clock.run(on), now: () => front.clock.now() },
    seek(time) {
      if (time <= 0) front = inFront() ?? front;
      front.seek(time);
    },
    rest: () => front.rest?.(),
  };

  /* A starter film, running in its thumbnail. One is mounted at a time. */
  let film: Mounted | null = null;
  let host: HTMLElement | null = null;
  let title = '';
  let seconds = 1;
  const FADE = 0.2;
  const row: StageSequence = {
    stage: starter, controls: null, manual: true,
    name: () => title,
    get length() { return seconds; },
    ready: () => film !== null,
    seek(time) {
      if (!film || !host) return;
      film.seek(Math.min(time, film.duration));
      host.style.opacity = clamp(Math.min(time, seconds - time) / FADE).toFixed(3);
    },
    rest() {
      film?.destroy();
      host?.remove();
      film = host = null;
    },
  };

  const all = [arrival, ...clips, row];
  let wanted: object | null = null;
  const clear = (except?: StageSequence) => { for (const each of all) if (each !== except) stagehand.drop(each); };
  const busy = (which: Clip) => stagehand.plays(which) || (front === which && stagehand.plays(arrival));
  const play = async (which: Clip) => {
    wanted = which;
    await which.load();
    if (wanted !== which) return;
    clear(which);
    stagehand.ask(which);
  };
  /** `most`: how many seconds of the film to run. */
  const run = async (link: HTMLElement, most = Infinity) => {
    const turn = wanted = { link };
    const thumb = link.querySelector<HTMLElement>('.starter__thumb')!;
    const name = link.dataset.starterFilm as FilmName;
    const file = await loadFilm(name);
    if (wanted !== turn) return;
    clear();
    row.rest!();
    const next = document.createElement('span');
    next.className = 'starter__film';
    next.setAttribute('aria-hidden', 'true');
    next.style.opacity = '0';
    // It covers the thumbnail just as its still does.
    const [wide, tall] = file.size ?? [1920, 1080];
    const scale = Math.max(thumb.clientWidth / wide, thumb.clientHeight / tall);
    next.style.width = `${wide * scale}px`;
    next.style.left = `${(thumb.clientWidth - wide * scale) / 2}px`;
    next.style.top = `${(thumb.clientHeight - tall * scale) * (tall > wide ? 0.3 : 0.5)}px`;
    thumb.append(next);
    // The thumbnails show the films in the dark.
    const mounted = await mountFilm(next, { ...file, theme: { ...file.theme, scheme: 'dark' } });
    if (wanted !== turn) {
      mounted.destroy();
      next.remove();
      return;
    }
    [film, host, title, seconds] = [mounted, next, name, Math.min(mounted.duration, most)];
    stagehand.ask(row);
  };
  const stop = () => {
    wanted = null;
    stagehand.drop(row);
  };

  // A mouse that moves over something, not a page that scrolls under a mouse that is still.
  let at = [NaN, NaN];
  let moved = false;
  addEventListener('pointermove', ({ clientX, clientY }) => {
    moved = !Number.isNaN(at[0]) && (clientX !== at[0] || clientY !== at[1]);
    at = [clientX, clientY];
  }, { capture: true, passive: true });
  const pointed = (element: HTMLElement, enter: () => void, leave = () => {}) => {
    let over = false;
    element.addEventListener('pointermove', ({ pointerType }) => {
      if (over || pointerType !== 'mouse' || !moved) return;
      over = true;
      if (!reduced.matches) enter();
    });
    element.addEventListener('pointerleave', () => {
      if (over) leave();
      over = false;
    });
  };
  clips.forEach((each, i) => {
    pointed(rail.cards[i], () => { if (!busy(each)) play(each); });
    const button = each.stage.querySelector<HTMLButtonElement>('[data-play]')!;
    button.hidden = false;
    button.addEventListener('click', () => play(each));
  });
  for (const link of starter.querySelectorAll<HTMLElement>('[data-starter-film]')) {
    let soon: ReturnType<typeof setTimeout>;
    // A pointer on its way to another row does not start each one it passes.
    pointed(link, () => { soon = setTimeout(run, 120, link); }, () => { clearTimeout(soon); stop(); });
    link.addEventListener('focus', () => { if (!reduced.matches && link.matches(':focus-visible')) run(link); });
    link.addEventListener('blur', stop);
  }

  // The next clip loads once someone is at the rail.
  const near = () => {
    if (reduced.matches) return;
    for (const step of [-1, 1]) clips[rail.current() + step]?.load();
  };
  for (const type of ['pointerenter', 'focusin']) rail.root.addEventListener(type, near, { once: true });
  reduced.addEventListener('change', () => {
    if (!reduced.matches) return;
    wanted = null;
    clear();
  });
  let introduced = false;
  rail.onSettle(card => {
    if (reduced.matches) return;
    if (clips[card]) {
      if (!busy(clips[card])) play(clips[card]);
    } else if (!introduced) {
      introduced = true;
      run(starter.querySelector<HTMLElement>('[data-starter-film=craft-reel]')!, 4.6);
    }
  });
  return all;
}
