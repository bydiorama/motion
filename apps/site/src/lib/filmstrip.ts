import { number, sections } from './content';
import { createIntro } from './intro';
import { pointOut, reduced, swapText } from './motion';
import { beat, EDIT, OPENING_SECONDS } from './opening';
import { activeChapter, readingProgress, spread } from './position';

const canPin = matchMedia('(min-height: 600px), (max-width: 800px) and (min-height: 568px)');
const at = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
const LABEL_GAP = 0.076;
const TAKES_OVER = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/** Eases a value towards its target each frame, so a wheel notch reads as movement. */
function follower(apply: (value: number) => void) {
  let value = NaN;
  let target = 0;
  let last = 0;
  let frame = 0;
  const step = (now: number) => {
    const gap = target - value;
    value = Math.abs(gap) < 0.0005 ? target : value + gap * (1 - Math.exp(-Math.min(now - last, 64) / 70));
    last = now;
    frame = value === target ? 0 : requestAnimationFrame(step);
    apply(value);
  };
  return {
    to(next: number) {
      target = next;
      if (Number.isNaN(value)) return this.jump(next);
      if (!frame && value !== target) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    },
    jump(next: number) {
      cancelAnimationFrame(frame);
      frame = 0;
      value = target = next;
      apply(value);
    },
  };
}

export function filmstrip() {
  const root = document.documentElement;
  const intro = document.querySelector<HTMLElement>('[data-intro]');
  const stage = document.querySelector<HTMLElement>('[data-intro-stage]');
  const ending = document.querySelector<HTMLElement>('[data-intro-end]');
  const dock = document.querySelector<HTMLElement>('[data-dock]');
  const readout = dock?.querySelector<HTMLElement>('[data-dock-readout]');
  if (!intro || !stage || !ending || !dock || !readout) return;
  const film = createIntro(stage);
  const chapterNodes = sections.map(([id]) => document.getElementById(id)!);
  const dockLinks = [...dock.querySelectorAll<HTMLAnchorElement>('[data-dock-link]')];
  const libraryRows = [...document.querySelectorAll<HTMLElement>('[data-library-row]')];
  const libraryLinks = [...document.querySelectorAll<HTMLAnchorElement>('[data-library-link]')];

  let pinned = false;
  let frame = 0;
  let playFrame = 0;
  let paused = false;
  let start = 0;
  let run = 0;
  let normalEnd = 0;
  let lastTime = -1;
  let pageEnd = 0;
  let starts: number[] = [];
  let spots: number[] = [];
  let libraryInset = 0;
  let libraryStarts: number[] = [];
  let libraryExample = 0;
  let section = -1;
  // Fragments are the browser's own, back and forward included. But a link from outside is placed
  // before the pin adds its length, so a fresh visit is put on its section again.
  const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const landing = visit?.type === 'navigate' && location.hash ? document.getElementById(location.hash.slice(1)) : null;

  const currentTime = () => Math.round(1000 * readingProgress(scrollY, start, start + run)) / 100;
  const seek = (seconds: number) => {
    window.scrollTo({ top: start + run * seconds / OPENING_SECONDS, behavior: 'instant' });
    refresh();
  };
  const stop = () => {
    cancelAnimationFrame(playFrame);
    playFrame = 0;
    film.pause.textContent = 'Resume intro';
  };
  const play = () => {
    if (!pinned) return;
    stop();
    paused = false;
    const began = performance.now() - currentTime() * 1000;
    film.pause.textContent = 'Pause intro';
    const tick = (now: number) => {
      const t = Math.min(OPENING_SECONDS, (now - began) / 1000);
      seek(t);
      playFrame = t < OPENING_SECONDS ? requestAnimationFrame(tick) : 0;
    };
    playFrame = requestAnimationFrame(tick);
  };
  // Pointer and key input take over playback, except on the transport itself.
  const interrupt = (event: Event) => {
    if (event.type !== 'wheel' && event.target instanceof Node && film.pause.contains(event.target)
        && (!(event instanceof KeyboardEvent) || [' ', 'Enter'].includes(event.key))) return;
    // Keep Resume in the tab order. Hiding it on Tab can discard the browser's
    // newly chosen focus target on the next scroll event.
    if (playFrame) {
      stop();
      paused = true;
    }
  };
  for (const type of TAKES_OVER) window.addEventListener(type, interrupt, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playFrame) {
      stop();
      paused = true;
      refresh();
    }
  });
  film.play.addEventListener('click', play);
  film.pause.addEventListener('click', () => {
    if (!playFrame) return play();
    stop();
    paused = true;
  });
  film.range.addEventListener('input', () => {
    stop();
    seek(film.range.valueAsNumber);
  });
  const skip = () => {
    stop();
    window.scrollTo({ top: pinned ? start + run : normalEnd, behavior: 'instant' });
    refresh();
    film.last.focus({ preventScroll: true });
  };
  film.skip.addEventListener('click', event => { event.preventDefault(); skip(); });

  /* The page ruler. The pin is part of the intro, so playing the opening moves the page playhead too. */
  const page = follower(value => dock.style.setProperty('--at', value.toFixed(5)));
  const pageSpot = (y: number) => {
    const index = activeChapter(starts, y);
    const next = starts[index + 1] ?? pageEnd;
    return spots[index] + ((spots[index + 1] ?? 1) - spots[index]) * readingProgress(y, starts[index], next);
  };

  const refresh = () => {
    frame = 0;
    const y = scrollY;
    const time = pinned ? currentTime() : 0;
    if (time !== lastTime) {
      film.draw(time);
      lastTime = time;
    }
    if (!pinned || time >= EDIT || time === 0) paused = false;
    const showTransport = pinned && (playFrame !== 0 || paused);
    film.pause.hidden = !showTransport;
    film.cue.hidden = showTransport;
    const visible = pinned ? time >= EDIT : y >= normalEnd - 80;
    if (!visible && dock.contains(document.activeElement)) {
      (time > .55 ? film.range : film.first).focus({ preventScroll: true });
    }
    // The ruler transfer is a scrubbed part of the shot, including on reverse.
    const transfer = beat(time, 8.23, EDIT);
    if (pinned) {
      dock.style.transform = `translateY(${(1 - transfer) * 100}%)`;
      dock.style.visibility = transfer ? 'visible' : 'hidden';
    } else {
      dock.style.transform = dock.style.visibility = '';
    }
    dock.inert = !visible;
    dock.toggleAttribute('data-open', visible);

    const position = y + 2;
    const index = activeChapter(starts, position);
    if (index !== section) {
      section = index;
      chapterNodes.forEach((node, i) => node.toggleAttribute('data-current', i === index));
      swapText(readout, number(index) + ' ' + sections[index][1].toLowerCase());
      dockLinks.forEach((link, i) => {
        if (i === index) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
    // Skip updates to the hidden ruler. Match the intro clock during handoff,
    // then let the follower ease normal page scrolling.
    if (!pinned || transfer) {
      const spot = pageSpot(y);
      if (reduced.matches || (pinned && time < OPENING_SECONDS)) page.jump(spot);
      else page.to(spot);
    }
    const libraryIndex = activeChapter(libraryStarts, position + libraryInset);
    if (libraryIndex !== libraryExample) {
      libraryExample = libraryIndex;
      libraryLinks.forEach((link, i) => {
        if (i === libraryIndex) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
      // On a phone the links are one row that scrolls sideways; only the row moves, never the page.
      const link = libraryLinks[libraryIndex];
      const row = link?.parentElement;
      if (row && row.scrollWidth > row.clientWidth) {
        row.scrollTo({ left: link.offsetLeft - (row.clientWidth - link.offsetWidth) / 2, behavior: reduced.matches ? 'instant' : 'smooth' });
      }
    }
  };

  const measure = () => {
    const safeArea = getComputedStyle(root);
    const safe = parseFloat(safeArea.getPropertyValue('--safe-top')) + parseFloat(safeArea.getPropertyValue('--safe-bottom'));
    const canPlay = !reduced.matches && canPin.matches && innerHeight - safe >= 568;
    const switching = starts.length > 0 && canPlay !== pinned;
    const offset = scrollY - starts[1];
    const editing = pinned ? currentTime() >= EDIT : scrollY >= normalEnd - 80;
    if (!canPlay && pinned) stop();
    pinned = canPlay;
    intro.dataset.pinned = String(pinned);
    // Three screens of travel. Use the small viewport so collapsing browser bars don't scrub the film.
    run = pinned ? Math.round((stage.offsetHeight + parseFloat(getComputedStyle(stage).top)) * 3 / 100) * 100 : 0;
    root.style.setProperty('--pin-run', run + 'px');
    start = pinned ? at(intro) - parseFloat(getComputedStyle(stage).top) : 0;
    film.measure(pinned);
    lastTime = -1;
    normalEnd = at(ending);
    starts = chapterNodes.map((node, i) => i === 0 ? 0 : at(node));
    // Preserve the reader's place when reduced motion changes the document height.
    if (switching) {
      const top = offset >= -1 ? starts[1] + offset : editing ? (pinned ? start + run : normalEnd) : 0;
      window.scrollTo({ top, behavior: 'instant' });
    }
    pageEnd = root.scrollHeight - innerHeight;
    // Labels are spaced by how long each chapter looks, so the pin does not stretch the intro.
    const length = root.scrollHeight - run;
    spots = spread(starts.map((value, i) => i === 0 ? 0 : (value - run) / length), LABEL_GAP);
    dockLinks.forEach((link, i) => {
      const item = link.parentElement!;
      item.style.setProperty('--from', spots[i].toFixed(5));
      item.style.setProperty('--span', ((spots[i + 1] ?? 1) - spots[i]).toFixed(5));
    });
    // Match the example nearest the centre of the unobstructed reading area.
    const inset = parseFloat(getComputedStyle(libraryRows[0]).scrollMarginTop);
    libraryInset = (innerHeight - dock.offsetHeight + inset) / 2;
    libraryStarts = libraryRows.map(row => at(row));
    refresh();
  };

  // Tune and Notes land on their part of the example file and light it for a moment.
  for (const tool of dock.querySelectorAll<HTMLAnchorElement>('[data-dock-tool]')) {
    tool.addEventListener('click', event => {
      const target = document.getElementById(tool.hash.slice(1));
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'instant' : 'smooth' });
      target.focus({ preventScroll: true });
      pointOut(target);
    });
  }

  dock.hidden = false;
  window.addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(refresh); }, { passive: true });
  reduced.addEventListener('change', measure);
  canPin.addEventListener('change', measure);
  window.addEventListener('resize', measure, { passive: true });
  // On the next frame: measuring sets the pin's length, which resizes what is observed.
  new ResizeObserver(() => requestAnimationFrame(measure)).observe(document.querySelector('main')!);
  document.fonts.ready.then(measure);
  measure();
  root.dataset.filmstrip = 'ready';
  if (landing) {
    const land = () => {
      if (landing !== ending) return landing.scrollIntoView({ behavior: 'instant' });
      skip();
    };
    // The browser goes to the link by itself until the page has loaded. Were that a glide, Chromium
    // would add what is left of it to the place set here, so links glide only once the visit has landed.
    root.dataset.landing = '';
    const settled = new AbortController();
    const letGo = () => {
      settled.abort();
      delete root.dataset.landing;
    };
    const loaded = () => requestAnimationFrame(() => {
      if (settled.signal.aborted) return;
      land();
      requestAnimationFrame(letGo);
    });
    // Once the reader moves, the page is theirs.
    for (const type of TAKES_OVER) window.addEventListener(type, letGo, { passive: true, signal: settled.signal });
    if (document.readyState === 'complete') loaded();
    else window.addEventListener('load', loaded, { once: true, signal: settled.signal });
    land();
  }
}
