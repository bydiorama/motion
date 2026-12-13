import { media, number, sections } from './content';
import { drawEdge } from './edge';
import { createGround, type Ground } from './ground';
import { pointOut, reduced } from './motion';
import { chapters, HANDOVER, OPENING_SECONDS, openingTime, pinPlan, REST_SECONDS, timecode } from './opening';
import { activeChapter, clamp, readingProgress, spread } from './position';

const mobile = matchMedia('(max-width: 800px)');
/** Both frames fit above this height; on a shorter screen they follow each other as stills. */
const canPin = matchMedia('(min-height: 640px), (max-width: 800px) and (min-height: 600px)');
const at = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
const chapterStarts = chapters.map(({ start }) => start);
/** The least share of the page ruler a chapter label needs, so short chapters do not touch. */
const LABEL_GAP = 0.076;
/** How long the page takes to play itself when a reader presses the cue, and to rewind. */
const PLAY_MS = 3200;
const REPLAY_MS = 1100;
/** What a reader does to move the page themselves. */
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

/** Plays the scroll position to a destination. Any input from the reader takes over at once. */
function createGlide() {
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  for (const type of TAKES_OVER) window.addEventListener(type, stop, { passive: true });
  return (destination: number, duration: number) => {
    stop();
    const from = scrollY;
    const began = performance.now();
    const step = (now: number) => {
      const k = clamp((now - began) / duration);
      const eased = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2;
      window.scrollTo({ top: from + (destination - from) * eased, behavior: 'instant' });
      frame = k < 1 ? requestAnimationFrame(step) : 0;
    };
    frame = requestAnimationFrame(step);
  };
}

export function filmstrip() {
  const root = document.documentElement;
  const intro = document.querySelector<HTMLElement>('[data-intro]');
  const stage = document.querySelector<HTMLElement>('[data-intro-stage]');
  const opening = document.querySelector<HTMLElement>('[data-intro-open]');
  const canvas = document.querySelector<HTMLCanvasElement>('[data-intro-ground]');
  const wipe = document.querySelector<HTMLElement>('[data-intro-wipe]');
  const edge = document.querySelector<HTMLCanvasElement>('[data-intro-edge]');
  const ending = document.querySelector<HTMLElement>('[data-intro-end]');
  const openTitle = document.querySelector<HTMLElement>('[data-open-title]');
  const endTitle = document.querySelector<HTMLElement>('[data-end-title]');
  const code = document.querySelector<HTMLElement>('[data-timecode]');
  const chapterName = document.querySelector<HTMLElement>('[data-chapter-name]');
  const sceneName = document.querySelector<HTMLElement>('[data-scene-name]');
  const dock = document.querySelector<HTMLElement>('[data-dock]');
  const readout = dock?.querySelector<HTMLElement>('[data-dock-readout]');
  if (!intro || !stage || !opening || !canvas || !wipe || !edge || !ending || !openTitle || !endTitle || !code || !chapterName || !sceneName || !dock || !readout) return;
  const labels = [...document.querySelectorAll<HTMLElement>('[data-scene-chapter]')];
  const chapterNodes = sections.map(([id]) => document.getElementById(id)!);
  const dockLinks = [...dock.querySelectorAll<HTMLAnchorElement>('[data-dock-link]')];
  const libraryRows = [...document.querySelectorAll<HTMLElement>('[data-library-row]')];
  const libraryLinks = [...document.querySelectorAll<HTMLAnchorElement>('[data-library-link]')];
  const glide = createGlide();

  let pinned = false;
  let after = false;
  let frame = 0;
  let start = 0;
  let run = 0;
  let normalEnd = 0;
  let pageEnd = 0;
  let starts: number[] = [];
  let spots: number[] = [];
  let libraryStarts: number[] = [];
  let libraryExample = 0;
  let section = -1;
  let chapter = 0;
  let leadIn = 0;
  let ground: Ground | null = null;
  let requested = false;
  let edgeSize = '';
  // Fragments are the browser's own, back and forward included. But a link from outside is placed
  // before the pin adds its length, so a fresh visit is put on its section again.
  const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const landing = visit?.type === 'navigate' && location.hash ? document.getElementById(location.hash.slice(1)) : null;

  /* The opening */
  const showTime = (time: number) => {
    intro.style.setProperty('--at', String(time / OPENING_SECONDS));
    code.textContent = timecode(time);
    const index = activeChapter(chapterStarts, time);
    if (index !== chapter) {
      labels[chapter].removeAttribute('data-active');
      labels[index].setAttribute('data-active', '');
      chapterName.textContent = chapters[index].id;
      sceneName.textContent = chapters[index].scene;
      chapter = index;
    }
    if (pinned) ground?.draw(time);
  };
  const pinProgress = () => readingProgress(scrollY, start, start + run);
  const film = follower(time => {
    showTime(time);
    // The card comes in once the film has reached its last frame and the reader is still past it.
    if (pinned && !after && time > OPENING_SECONDS - 0.04 && pinProgress() >= HANDOVER) setAfter(true);
  });
  const stopLeadIn = () => {
    cancelAnimationFrame(leadIn);
    leadIn = 0;
  };
  const playLeadIn = () => {
    const began = performance.now();
    const step = (now: number) => {
      const time = Math.min(REST_SECONDS, (now - began) / 1000);
      leadIn = time < REST_SECONDS ? requestAnimationFrame(step) : 0;
      film.jump(time);
    };
    film.jump(0);
    leadIn = requestAnimationFrame(step);
  };

  /* The hand-over */
  const settle = () => { intro.dataset.settled = ''; };
  // Once the card is in, drop the slant so its text renders without a transform.
  wipe.addEventListener('transitionend', event => { if (event.target === wipe && after) settle(); });
  const setAfter = (next: boolean, instant = false) => {
    after = next;
    // Deactivate the outgoing frame before a reader can tab into a covered control.
    const losingFocus = (after ? opening : ending).contains(document.activeElement);
    opening.inert = after;
    ending.inert = !after;
    // Put the wipe back on its slant without animating, so it has somewhere to leave from.
    intro.dataset.snap = '';
    delete intro.dataset.settled;
    wipe.getBoundingClientRect();
    if (!instant) delete intro.dataset.snap;
    intro.dataset.handoff = after ? 'end' : 'open';
    if (instant) {
      if (after) settle();
      wipe.getBoundingClientRect();
      delete intro.dataset.snap;
    }
    if (losingFocus) (after ? endTitle : openTitle).focus({ preventScroll: true });
    showDock(after);
  };
  const showDock = (visible: boolean) => {
    if (!visible && dock.contains(document.activeElement)) openTitle.focus({ preventScroll: true });
    dock.inert = !visible;
    dock.toggleAttribute('data-open', visible);
  };

  /** The headline's real text box, on the opening: the ground keeps its art clear of it. */
  const copyBox = () => {
    const frameBox = opening.getBoundingClientRect();
    const scene = openTitle.parentElement!;
    const text = document.createRange();
    text.selectNodeContents(openTitle);
    return {
      right: text.getBoundingClientRect().right - frameBox.left,
      top: scene.getBoundingClientRect().top - frameBox.top,
      inset: parseFloat(getComputedStyle(scene).paddingLeft),
    };
  };

  /* The page ruler. The pin is part of the intro, so playing the opening moves the page playhead too. */
  const page = follower(value => dock.style.setProperty('--at', value.toFixed(5)));
  const pageSpot = (y: number) => {
    const index = activeChapter(starts, y);
    const next = starts[index + 1] ?? pageEnd;
    return spots[index] + ((spots[index + 1] ?? 1) - spots[index]) * readingProgress(y, starts[index], next);
  };

  const refresh = () => {
    frame = 0;
    const progress = pinProgress();
    if (pinned) {
      if (leadIn && scrollY > 2) stopLeadIn();
      if (after && progress < HANDOVER) setAfter(false);
      intro.toggleAttribute('data-playing', progress > 0.01);
      if (!leadIn) {
        // Past the pin there is nothing left to watch, so a jump lands on the finished frame.
        if (progress === 1) film.jump(OPENING_SECONDS);
        else film.to(openingTime(progress));
      }
    } else {
      showDock(scrollY >= normalEnd - 80);
    }

    const position = scrollY + 2;
    const index = activeChapter(starts, position);
    if (index !== section) {
      section = index;
      chapterNodes.forEach((node, i) => node.toggleAttribute('data-current', i === index));
      readout.textContent = number(index) + ' ' + sections[index][1].toLowerCase();
      dockLinks.forEach((link, i) => {
        if (i === index) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
    const spot = pageSpot(scrollY);
    if (reduced.matches) page.jump(spot);
    else page.to(spot);
    const libraryIndex = activeChapter(libraryStarts, position + 40);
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
    const wasPinned = pinned;
    pinned = !reduced.matches && canPin.matches;
    intro.dataset.pinned = String(pinned);
    if (pinned) {
      const header = parseFloat(getComputedStyle(stage).top) || 0;
      const stageHeight = opening.offsetHeight;
      const plan = pinPlan(stageHeight + header, stageHeight, ending.offsetHeight, mobile.matches);
      run = plan.run;
      root.style.setProperty('--pin-run', run + 'px');
      root.style.setProperty('--pin-overlap', plan.overlap + 'px');
      // The slant covers a fifth of the frame's width, whatever its height. Its edge is drawn once per size.
      const frameSize = { width: stage.clientWidth, height: stage.clientHeight };
      const size = `${frameSize.width} ${frameSize.height} ${devicePixelRatio}`;
      if (size !== edgeSize) {
        edgeSize = size;
        const slope = (0.2 * frameSize.width) / frameSize.height;
        const reach = drawEdge(edge, { ...frameSize, slope })?.reach ?? 0;
        root.style.setProperty('--wipe-angle', Math.atan(slope).toFixed(4) + 'rad');
        root.style.setProperty('--wipe-reach', reach + 'px');
      }
      start = at(intro) - header;
      const progress = pinProgress();
      if (!wasPinned) setAfter(progress >= HANDOVER, true);
      ground?.resize(copyBox());
      intro.toggleAttribute('data-live', Boolean(ground));
      if (!leadIn) film.jump(openingTime(progress));
      if (!requested) {
        requested = true;
        createGround(canvas, media('hero.png')).then(created => {
          ground = created;
          if (!ground || !pinned) return;
          ground.resize(copyBox());
          intro.setAttribute('data-live', '');
          // A reader who has already settled on the page should not see it start over.
          if (!landing && scrollY < 2 && performance.now() < 2500) playLeadIn();
          else film.jump(openingTime(pinProgress()));
        });
      }
    } else {
      stopLeadIn();
      run = 0;
      for (const name of ['--pin-run', '--pin-overlap']) root.style.removeProperty(name);
      delete intro.dataset.handoff;
      delete intro.dataset.settled;
      intro.removeAttribute('data-live');
      intro.removeAttribute('data-playing');
      opening.inert = false;
      ending.inert = false;
      film.jump(REST_SECONDS);
    }
    normalEnd = at(ending);
    starts = chapterNodes.map((node, i) => i === 0 ? 0 : at(node));
    pageEnd = root.scrollHeight - innerHeight;
    // Labels are spaced by how long each chapter looks, so the pin does not stretch the intro.
    const length = root.scrollHeight - run;
    spots = spread(starts.map((value, i) => i === 0 ? 0 : (value - run) / length), LABEL_GAP);
    dockLinks.forEach((link, i) => {
      const item = link.parentElement!;
      item.style.setProperty('--from', spots[i].toFixed(5));
      item.style.setProperty('--span', ((spots[i + 1] ?? 1) - spots[i]).toFixed(5));
    });
    libraryStarts = libraryRows.map(row => at(row));
    refresh();
  };

  const handoverTop = () => start + run * (HANDOVER + 0.04);
  document.querySelector('[data-intro-end-link]')?.addEventListener('click', event => {
    event.preventDefault();
    if (pinned) return glide(handoverTop(), PLAY_MS);
    window.scrollTo({ top: normalEnd, behavior: 'instant' });
    endTitle.focus({ preventScroll: true });
  });
  document.querySelector('[data-replay]')?.addEventListener('click', event => {
    event.preventDefault();
    if (pinned) return glide(0, REPLAY_MS);
    window.scrollTo({ top: 0, behavior: 'instant' });
    openTitle.focus({ preventScroll: true });
  });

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
  showDock(false);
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
      window.scrollTo({ top: pinned ? handoverTop() : normalEnd, behavior: 'instant' });
      if (pinned) film.jump(OPENING_SECONDS);
      endTitle.focus({ preventScroll: true });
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
