import { media, number } from './content';
import { filmstrip } from './filmstrip';
import { arrive, reduced, reveals, swapText } from './motion';
import { onNearing } from './nearing';
import { clamp, nearestSnap, readingProgress } from './position';
import type { Rail } from './films';
import type { startStages, ThemePreview } from './stages';
import { createThemeSweep } from './sweep';
import { createTune } from './tune';

const mobile = matchMedia('(max-width: 800px)');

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

/**
 * Tab goes straight to the next control. Links still glide, but Chromium drops a glide towards focus
 * when another scroller moves at the same moment, and the focused control would stay off the screen.
 * WebKit drops its scroll too, when it holds the page still against something that rises into place.
 */
function tabbing() {
  const { style } = document.documentElement;
  const direct = (on: boolean) => {
    style.scrollBehavior = on ? 'auto' : '';
    style.setProperty('overflow-anchor', on ? 'none' : '');
  };
  document.addEventListener('keydown', ({ key }) => {
    // The first of two keys, such as Shift and Tab, says nothing yet.
    if (!['Alt', 'Shift', 'Control', 'Meta'].includes(key)) direct(key === 'Tab');
  }, { capture: true });
  document.addEventListener('pointerdown', () => direct(false), { capture: true, passive: true });
}

/** Where the rail's playhead rests on the first card. */
const RAIL_REST = 0.106;

function rail(): Rail | null {
  const root = document.querySelector<HTMLElement>('[data-rail]');
  const track = root?.querySelector<HTMLElement>('[data-rail-track]');
  const prev = root?.querySelector<HTMLButtonElement>('[data-rail-prev]');
  const next = root?.querySelector<HTMLButtonElement>('[data-rail-next]');
  const counter = root?.querySelector<HTMLElement>('[data-rail-number]');
  const controls = root?.querySelector<HTMLElement>('[data-rail-controls]');
  if (!root || !track || !prev || !next || !counter || !controls) return null;
  const cards = [...track.querySelectorAll<HTMLElement>('[data-rail-card]')];
  let offsets: number[] = [];
  let active = -1;
  let frame = 0;

  const refresh = () => {
    frame = 0;
    const span = offsets.at(-1) ?? 0;
    root.style.setProperty('--at', (RAIL_REST + (1 - RAIL_REST) * readingProgress(track.scrollLeft, 0, span)).toFixed(4));
    const current = heading ?? nearestSnap(offsets, track.scrollLeft);
    if (current === active) return;
    active = current;
    cards.forEach((card, i) => card.setAttribute('aria-current', String(i === active)));
    swapText(counter, number(active));
    prev.setAttribute('aria-disabled', String(active === 0));
    next.setAttribute('aria-disabled', String(active === cards.length - 1));
  };
  const measure = () => {
    const middle = track.getBoundingClientRect().left + track.clientWidth / 2;
    offsets = cards.map(card => {
      const { left, width } = card.getBoundingClientRect();
      return clamp(left + width / 2 - middle + track.scrollLeft, 0, track.scrollWidth - track.clientWidth);
    });
    refresh();
  };
  // While the rail is still travelling, a second press counts on from where it is heading.
  let heading: number | null = null;
  let resting: ReturnType<typeof setTimeout>;
  let settled = 0;
  let told: (card: number) => void = () => {};
  const from = () => heading ?? active;
  const interrupt = () => { heading = null; };
  track.addEventListener('pointerdown', interrupt, { passive: true });
  track.addEventListener('wheel', event => { if (event.deltaX) interrupt(); }, { passive: true });
  const go = (index: number) => {
    const to = clamp(index, 0, cards.length - 1);
    if (Math.abs(track.scrollLeft - offsets[to]) < 1 && heading === null) return;
    heading = to;
    refresh();
    track.scrollTo({ left: offsets[heading], behavior: reduced.matches ? 'instant' : 'smooth' });
  };
  next.addEventListener('click', () => go(from() + 1));
  prev.addEventListener('click', () => go(from() - 1));
  track.addEventListener('scroll', () => {
    clearTimeout(resting);
    resting = setTimeout(() => {
      heading = null;
      refresh();
      if (settled === active) return;
      settled = active;
      told(active);
    }, 120);
    if (!frame) frame = requestAnimationFrame(refresh);
  }, { passive: true });
  track.addEventListener('keydown', event => {
    const destinations = { ArrowLeft: from() - 1, ArrowRight: from() + 1, Home: 0, End: cards.length - 1 };
    const index = destinations[event.key as keyof typeof destinations];
    if (index !== undefined) {
      event.preventDefault();
      go(index);
    }
  });
  controls.hidden = false;
  new ResizeObserver(measure).observe(track);
  measure();
  return {
    root, cards, current: () => active,
    follow(index) {
      // Playback drives the rail. Its own scroll events must not cue another film.
      settled = index;
      if (heading !== index) go(index);
    },
    onSettle: callback => { told = callback; },
  };
}

/** The preview rests on its still. A theme chosen sweeps in from whatever is on show. */
function themePreview(): ThemePreview | null {
  const root = document.querySelector<HTMLElement>('[data-theme-preview]');
  const image = root?.querySelector<HTMLImageElement>('[data-theme-image]');
  const from = root?.querySelector('[data-theme-from]');
  const to = root?.querySelector('[data-theme-to]');
  if (!root || !image || !from || !to) return null;
  const inputs = [...root.querySelectorAll<HTMLInputElement>('input[type=radio]')];
  const settings = [...root.querySelectorAll<HTMLElement>('[data-theme-setting]')];
  const sweep = createThemeSweep(image, image.dataset.themeStart!);
  let chosen = inputs.findIndex(input => input.checked);

  inputs.forEach((input, index) => {
    input.disabled = false;
    input.addEventListener('change', () => {
      swapText(from, inputs[chosen].dataset.caption!);
      swapText(to, input.dataset.caption!);
      settings[chosen].hidden = true;
      settings[index].hidden = false;
      arrive(settings[index]);
      chosen = index;
      sweep.sweep(media(input.value));
    });
  });
  return { root, image, sweep, start: image.dataset.themeStart!, end: media(inputs[chosen].value) };
}

/** The sequences, and the library code they share, load once Films is half a screen away. */
function stages(parts: Parameters<typeof startStages>[0]) {
  const films = document.getElementById('films');
  if (films) onNearing(films, () => { import('./stages').then(({ startStages }) => startStages(parts)); });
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
        swapText(feedback, 'Copied');
        button.dataset.copied = '';
        if (status) status.textContent = 'Copied to clipboard.';
      } catch {
        swapText(feedback, 'Retry');
        delete button.dataset.copied;
        if (status) status.textContent = 'Could not copy to clipboard. Check browser permissions and try again.';
      }
      timer = setTimeout(() => {
        swapText(feedback, label ?? '');
        delete button.dataset.copied;
        if (status) status.textContent = '';
      }, 2000);
    });
  }
}

function start() {
  navigation();
  tabbing();
  filmstrip();
  stages({ rail: rail(), theme: themePreview(), tune: createTune() });
  copyActions();
  reveals();
}

// WebKit can execute the module before it applies the page stylesheet. Measuring
// then would briefly choose the static layout and land fragments on the wrong screen.
const pending = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].filter(link => !link.sheet);
if (!pending.length || document.readyState === 'complete') start();
else {
  const ready = new AbortController();
  const run = () => {
    ready.abort();
    start();
  };
  for (const link of pending) link.addEventListener('load', () => {
    if (pending.every(item => item.sheet)) run();
  }, { signal: ready.signal });
  window.addEventListener('load', run, { signal: ready.signal });
}
