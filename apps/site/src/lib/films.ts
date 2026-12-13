/**
 * The film rail. A card's clip plays over its still, and the starter card plays the library's own
 * film files in their thumbnails. All of them go through the page's player, one at a time.
 */
import { loadFilm, mountFilm, type FilmName, type Mounted } from './film';
import { reduced } from './motion';
import type { StageSequence } from './player';
import { clamp } from './position';
import { createReel, type Clip as Playable } from './reel';
import { showing } from './sequence';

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
  ask(sequence: StageSequence, how?: { goOn: boolean }): void;
  stop(sequence: StageSequence): void;
  drop(sequence: StageSequence): void;
}

interface Clip extends Playable {
  frame: HTMLElement;
  /** Its round button: Pause while the clip moves, Play otherwise. */
  button: HTMLButtonElement;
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
    frame,
    button: frame.querySelector<HTMLButtonElement>('[data-play]')!,
    name: frame.dataset.title!,
    get length() { return video.duration || 1; },
    load: () => loading ??= new Promise(resolve => {
      video.addEventListener('loadedmetadata', () => resolve(), { once: true });
      video.addEventListener('error', () => { failed = true; resolve(); }, { once: true });
      video.src = frame.dataset.clip!;
    }),
    ready: () => video.readyState > 0 && !failed,
    failed: () => failed,
    run(on) {
      if (!on) return video.pause();
      // Where the browser will not play it, the still stands.
      video.play().catch((error: Error) => { failed = error.name !== 'AbortError'; });
    },
    now: () => failed || video.ended ? Infinity : video.currentTime,
    seek(time) {
      if (time <= 0) {
        if (video.currentTime) video.currentTime = 0;
        return still();
      }
      if (failed) return still();
      video.hidden = bar.hidden = video.readyState < 2;
      bar.style.transform = `scaleX(${clamp(time / this.length).toFixed(4)})`;
      // The line fills and goes: at rest a card has none.
      bar.toggleAttribute('data-ended', time >= this.length);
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

  /* The section arrives: the cards in view play once, from the left. */
  const dock = document.querySelector<HTMLElement>('[data-dock]');
  const reel = createReel(clips, {
    front: () => clips[rail.current()],
    across: () => {
      const sides = rail.root.getBoundingClientRect();
      return clips.filter(({ frame }) => {
        const { left, right, width } = frame.getBoundingClientRect();
        return showing({ top: left - sides.left, bottom: right - sides.left }, sides.width) >= .6 * width;
      });
    },
    // Less than it takes to start: the cards rise a little as they come in, and a reader moves a little.
    stays: () => {
      const { top, bottom, height } = clips[0].frame.getBoundingClientRect();
      const view = innerHeight - (dock?.offsetHeight ?? 0);
      return showing({ top, bottom }, view) >= 0.5 * Math.min(height, view);
    },
    hidden: () => document.hidden,
    time: () => performance.now() / 1000,
    onChange: moving => clips.forEach(({ button, name }, i) => {
      const plays = clips[i] === moving;
      button.toggleAttribute('data-playing', plays);
      button.setAttribute('aria-label', (plays ? 'Pause ' : 'Play ') + name);
    }),
  });
  /** The clip the visitor paused. Its button takes it on from there. */
  let held: Clip | null = null;
  const clipRun: StageSequence = {
    ...reel.sequence, visible: .74, stage: clips[0].frame, controls: null, anytime: true,
    rest() {
      held = null;
      reel.sequence.rest();
    },
  };
  // A press anywhere on the rail, such as a swipe or its arrows, takes over.
  rail.root.addEventListener('pointerdown', reel.finish, { passive: true });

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

  let wanted: object | null = null;
  const clear = () => { for (const each of [clipRun, row]) stagehand.drop(each); };
  const play = async (which: Clip) => {
    wanted = which;
    await which.load();
    if (wanted !== which || !which.ready()) return;
    const goOn = held === which;
    held = null;
    stagehand.drop(row);
    reel.cue(which);
    stagehand.ask(clipRun, { goOn });
  };
  const pause = (which: Clip) => {
    wanted = null;
    held = which;
    stagehand.stop(clipRun);
  };
  /** A clip that is playing carries on, as the last of its run. */
  const turnTo = (which: Clip) => {
    if (reel.plays(which)) reel.finish();
    else play(which);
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
    // One that was paused waits for its button.
    pointed(rail.cards[i], () => { if (held !== each) turnTo(each); });
    each.button.hidden = false;
    each.button.addEventListener('click', () => reel.plays(each) ? pause(each) : play(each));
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
    if (clips[card]) return turnTo(clips[card]);
    stagehand.drop(clipRun);
    if (introduced) return;
    introduced = true;
    run(starter.querySelector<HTMLElement>('[data-starter-film=craft-reel]')!, 4.6);
  });
  return [clipRun, row];
}
