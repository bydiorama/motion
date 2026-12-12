import { media, number, sections } from './content';
import { activeChapter, clamp, nearestSnap, readingProgress } from './position';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 800px)');
const canPin = matchMedia('(min-height: 740px)');
const at = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
const fraction = (value: number) => value * 100 + '%';

function navigation() {
  const toggle = document.querySelector<HTMLButtonElement>('[data-menu]');
  const nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;

  const open = () => toggle.getAttribute('aria-expanded') === 'true';
  const setOpen = (value: boolean) => {
    toggle.setAttribute('aria-expanded', String(value));
    toggle.setAttribute('aria-label', value ? 'Close menu' : 'Open menu');
    nav.hidden = mobile.matches && !value;
  };
  toggle.hidden = false;
  setOpen(false);
  mobile.addEventListener('change', () => setOpen(false));
  toggle.addEventListener('click', () => setOpen(!open()));
  nav.addEventListener('click', event => {
    const target = event.target;
    if (mobile.matches && target instanceof HTMLAnchorElement) {
      setOpen(false);
      if (target.hash && target.origin === location.origin) {
        const heading = document.getElementById(target.hash.slice(1) + '-title');
        heading?.setAttribute('tabindex', '-1');
        heading?.focus({ preventScroll: true });
      }
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && open()) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', event => {
    if (open() && event.target instanceof Node && !nav.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
  });
}

function rail() {
  const root = document.querySelector<HTMLElement>('[data-rail]');
  const track = root?.querySelector<HTMLElement>('[data-rail-track]');
  const prev = root?.querySelector<HTMLButtonElement>('[data-rail-prev]');
  const next = root?.querySelector<HTMLButtonElement>('[data-rail-next]');
  const counter = root?.querySelector<HTMLOutputElement>('[data-rail-count]');
  const controls = root?.querySelector<HTMLElement>('[data-rail-controls]');
  if (!root || !track || !prev || !next || !counter || !controls) return;
  const cards = [...track.querySelectorAll<HTMLElement>('[data-rail-card]')];
  let offsets: number[] = [];
  let active = -1;
  let frame = 0;

  const refresh = () => {
    frame = 0;
    const span = offsets.at(-1) ?? 0;
    root.style.setProperty('--reading', fraction(readingProgress(track.scrollLeft, 0, span)));
    const current = nearestSnap(offsets, track.scrollLeft);
    if (current === active) return;
    active = current;
    counter.value = number(active) + ' / ' + String(cards.length).padStart(2, '0');
    prev.setAttribute('aria-disabled', String(active === 0));
    next.setAttribute('aria-disabled', String(active === cards.length - 1));
  };
  const measure = () => {
    const first = cards[0].getBoundingClientRect().left;
    offsets = cards.map(card => card.getBoundingClientRect().left - first);
    refresh();
  };
  const go = (index: number) => track.scrollTo({ left: offsets[clamp(index, 0, cards.length - 1)], behavior: 'instant' });
  next.addEventListener('click', () => go(active + 1));
  prev.addEventListener('click', () => go(active - 1));
  track.addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(refresh); }, { passive: true });
  track.addEventListener('keydown', event => {
    if (event.target !== track) return;
    const destinations = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: cards.length - 1 };
    const index = destinations[event.key as keyof typeof destinations];
    if (index !== undefined) {
      event.preventDefault();
      go(index);
    }
  });
  controls.hidden = false;
  new ResizeObserver(measure).observe(track);
  measure();
}

function filmstrip() {
  const intro = document.querySelector<HTMLElement>('[data-intro]');
  const stage = document.querySelector<HTMLElement>('[data-intro-stage]');
  const opening = document.querySelector<HTMLElement>('[data-intro-open]');
  const ending = document.querySelector<HTMLElement>('[data-intro-end]');
  const openTitle = document.querySelector<HTMLElement>('[data-open-title]');
  const endTitle = document.querySelector<HTMLElement>('[data-end-title]');
  const dock = document.querySelector<HTMLElement>('[data-dock]');
  const readout = dock?.querySelector<HTMLElement>('[data-dock-readout]');
  if (!intro || !stage || !opening || !ending || !openTitle || !endTitle || !dock || !readout) return;
  const chapterNodes = sections.map(([id]) => document.getElementById(id)!);
  const dockLinks = [...dock.querySelectorAll<HTMLAnchorElement>('[data-dock-link]')];
  const libraryRows = [...document.querySelectorAll<HTMLElement>('[data-library-row]')];
  const libraryLinks = [...document.querySelectorAll<HTMLAnchorElement>('[data-library-link]')];
  let pinned = false;
  let handoff = false;
  let frame = 0;
  let start = 0;
  let end = 0;
  let normalEnd = 0;
  let starts: number[] = [];
  let libraryStarts: number[] = [];

  const applyPanelState = (after: boolean) => {
    // Deactivate the outgoing panel before a viewer can tab into a covered control.
    const focused = document.activeElement;
    const losingFocus = (after ? opening : ending).contains(focused);
    opening.inert = after;
    ending.inert = !after;
    intro.dataset.handoff = after ? 'end' : 'open';
    if (losingFocus) (after ? endTitle : openTitle).focus({ preventScroll: true });
  };
  const refresh = () => {
    frame = 0;
    const progress = readingProgress(scrollY, start, end);
    const after = pinned ? progress >= 0.64 : scrollY >= normalEnd - 80;
    if (pinned && handoff !== after) applyPanelState(after);
    handoff = after;
    intro.style.setProperty('--reading', fraction(0.09 + progress * 0.9));

    if (dock.hidden !== !after) {
      if (!after && dock.contains(document.activeElement)) openTitle.focus({ preventScroll: true });
      dock.hidden = !after;
    }
    const position = scrollY + 2;
    const index = activeChapter(starts, position);
    readout.textContent = number(index) + ' ' + sections[index][1].toLowerCase();
    dockLinks.forEach((link, i) => {
      if (i === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    const chapterProgress = index === 0 ? 0.08 : readingProgress(position, starts[index], starts[index + 1] ?? document.documentElement.scrollHeight);
    dock.style.setProperty('--reading', fraction((index + chapterProgress) / sections.length));
    const libraryIndex = activeChapter(libraryStarts, position + 40);
    libraryLinks.forEach((link, i) => {
      if (i === libraryIndex) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };
  const measure = () => {
    pinned = !reduced.matches && canPin.matches;
    intro.dataset.pinned = String(pinned);
    if (!pinned) {
      opening.inert = false;
      ending.inert = false;
      delete intro.dataset.handoff;
    } else {
      start = at(intro);
      end = start + intro.offsetHeight - stage.offsetHeight;
      handoff = readingProgress(scrollY, start, end) >= 0.64;
      applyPanelState(handoff);
    }
    normalEnd = at(ending);
    starts = chapterNodes.map(node => at(node));
    libraryStarts = libraryRows.map(row => at(row));
    refresh();
  };
  const showEnd = () => {
    window.scrollTo({ top: pinned ? start + (end - start) * 0.84 : normalEnd, behavior: 'instant' });
    refresh();
    endTitle.focus({ preventScroll: true });
  };
  const replay = () => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    refresh();
    openTitle.focus({ preventScroll: true });
  };
  document.querySelector('[data-intro-end-link]')?.addEventListener('click', event => {
    event.preventDefault();
    showEnd();
  });
  document.querySelector('[data-replay]')?.addEventListener('click', event => {
    event.preventDefault();
    replay();
  });

  // Use native fragment navigation elsewhere, including back/forward and deep links.
  if (location.hash === '#intro-end') {
    window.addEventListener('load', showEnd, { once: true });
    if (document.readyState === 'complete') showEnd();
  }
  window.addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(refresh); }, { passive: true });
  reduced.addEventListener('change', measure);
  canPin.addEventListener('change', measure);
  window.addEventListener('resize', measure, { passive: true });
  new ResizeObserver(measure).observe(document.querySelector('main')!);
  document.fonts.ready.then(measure);
  measure();
  document.documentElement.dataset.filmstrip = 'ready';
}

function themePreview() {
  const root = document.querySelector('[data-theme-preview]');
  const image = root?.querySelector<HTMLImageElement>('[data-theme-image]');
  const setting = root?.querySelector('[data-theme-setting]');
  const caption = root?.querySelector('[data-theme-caption]');
  if (!root || !image || !setting || !caption) return;
  for (const input of root.querySelectorAll<HTMLInputElement>('input[type=radio]')) {
    input.disabled = false;
    input.addEventListener('change', () => {
      image.src = media(input.value);
      setting.textContent = '"theme": ' + input.dataset.setting;
      caption.textContent = input.dataset.caption ?? '';
    });
  }
}

function copyActions() {
  const status = document.querySelector<HTMLElement>('[data-copy-status]');
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    button.hidden = false;
    button.disabled = false;
    const feedback = button.querySelector('[data-copy-label]') ?? button;
    const label = feedback.textContent;
    let timer: ReturnType<typeof setTimeout>;
    button.addEventListener('click', async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(button.dataset.copy ?? '');
        feedback.textContent = 'Copied';
        if (status) status.textContent = 'Copied to clipboard.';
      } catch {
        feedback.textContent = feedback === button ? 'Copy failed' : 'Retry';
        if (status) status.textContent = 'Could not copy to clipboard. Check browser permissions and try again.';
      }
      timer = setTimeout(() => { feedback.textContent = label; if (status) status.textContent = ''; }, 2000);
    });
  }
}

navigation();
rail();
filmstrip();
themePreview();
copyActions();
