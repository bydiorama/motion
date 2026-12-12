import { media, number } from './content';
import { filmstrip } from './filmstrip';
import { createPictureSwap, reduced, reveals, swapText } from './motion';
import { clamp, nearestSnap, readingProgress } from './position';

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

function rail() {
  const root = document.querySelector<HTMLElement>('[data-rail]');
  const track = root?.querySelector<HTMLElement>('[data-rail-track]');
  const prev = root?.querySelector<HTMLButtonElement>('[data-rail-prev]');
  const next = root?.querySelector<HTMLButtonElement>('[data-rail-next]');
  const counter = root?.querySelector<HTMLElement>('[data-rail-number]');
  const controls = root?.querySelector<HTMLElement>('[data-rail-controls]');
  if (!root || !track || !prev || !next || !counter || !controls) return;
  const cards = [...track.querySelectorAll<HTMLElement>('[data-rail-card]')];
  let offsets: number[] = [];
  let active = -1;
  let frame = 0;

  const refresh = () => {
    frame = 0;
    const span = offsets.at(-1) ?? 0;
    root.style.setProperty('--at', readingProgress(track.scrollLeft, 0, span).toFixed(4));
    const current = nearestSnap(offsets, track.scrollLeft);
    if (current === active) return;
    active = current;
    swapText(counter, number(active));
    prev.setAttribute('aria-disabled', String(active === 0));
    next.setAttribute('aria-disabled', String(active === cards.length - 1));
  };
  const measure = () => {
    const first = cards[0].getBoundingClientRect().left;
    offsets = cards.map(card => card.getBoundingClientRect().left - first);
    refresh();
  };
  // While the rail is still travelling, a second press counts on from where it is heading.
  let heading: number | null = null;
  let resting: ReturnType<typeof setTimeout>;
  const from = () => heading ?? active;
  const go = (index: number) => {
    heading = clamp(index, 0, cards.length - 1);
    track.scrollTo({ left: offsets[heading], behavior: reduced.matches ? 'instant' : 'smooth' });
  };
  next.addEventListener('click', () => go(from() + 1));
  prev.addEventListener('click', () => go(from() - 1));
  track.addEventListener('scroll', () => {
    clearTimeout(resting);
    resting = setTimeout(() => { heading = null; }, 120);
    if (!frame) frame = requestAnimationFrame(refresh);
  }, { passive: true });
  track.addEventListener('keydown', event => {
    if (event.target !== track) return;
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
}

function themePreview() {
  const root = document.querySelector('[data-theme-preview]');
  const image = root?.querySelector<HTMLImageElement>('[data-theme-image]');
  const setting = root?.querySelector('[data-theme-setting]');
  const caption = root?.querySelector('[data-theme-caption]');
  if (!root || !image || !setting || !caption) return;
  const show = createPictureSwap(image);
  for (const input of root.querySelectorAll<HTMLInputElement>('input[type=radio]')) {
    input.disabled = false;
    input.addEventListener('change', () => {
      show(media(input.value));
      swapText(setting, '"theme": ' + input.dataset.setting);
      swapText(caption, input.dataset.caption ?? '');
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
        swapText(feedback, 'Copied');
        if (status) status.textContent = 'Copied to clipboard.';
      } catch {
        swapText(feedback, 'Retry');
        if (status) status.textContent = 'Could not copy to clipboard. Check browser permissions and try again.';
      }
      timer = setTimeout(() => { swapText(feedback, label ?? ''); if (status) status.textContent = ''; }, 2000);
    });
  }
}

navigation();
rail();
filmstrip();
themePreview();
copyActions();
reveals();
