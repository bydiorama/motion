/** Motion shared across the page. Durations and curves are the Diorama UI tokens; nothing sets its own. */
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export function duration(step: 'fast' | 'base' | 'slow' | 'enter' | 'loop') {
  const value = token('--ui-duration-' + step);
  return parseFloat(value) * (value.endsWith('ms') ? 1 : 1000);
}
export const ease = (curve: 'default' | 'in' | 'out') => token('--ui-ease-' + curve);

/** Brings a new value in: it rises into place, or only fades with reduced motion. */
export function arrive(element: Element) {
  const rise = reduced.matches ? 'none' : 'translateY(5px)';
  element.animate([{ opacity: 0, transform: rise }, { opacity: 1, transform: 'none' }], { duration: duration('base'), easing: ease('out') });
}

/** Replaces an element's text. */
export function swapText(element: Element, text: string) {
  if (element.textContent === text) return;
  element.textContent = text;
  arrive(element);
}

/** Lights a part of an example for a moment, so a jump from the dock shows where it landed. */
export function pointOut(element: Element) {
  element.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: duration('loop'), easing: 'linear', pseudoElement: '::after' });
}

/**
 * Reveals each `[data-reveal]` group's cells once, as it arrives. Groups the reader has already
 * reached or passed are simply there. Without script or with reduced motion nothing is hidden.
 */
export function reveals() {
  const groups = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
  const finish = (group: HTMLElement) => { group.dataset.reveal = 'done'; };
  if (reduced.matches) return groups.forEach(finish);
  for (const group of groups) [...group.children].forEach((cell, i) => (cell as HTMLElement).style.setProperty('--cell', String(i)));

  let first = true;
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      if (!isIntersecting) continue;
      const group = target as HTMLElement;
      observer.unobserve(group);
      if (first || boundingClientRect.bottom < 0) {
        finish(group);
        continue;
      }
      group.dataset.reveal = 'in';
      // Once it has arrived, the cells go back to their own transitions.
      const last = group.lastElementChild;
      const settle = (event: TransitionEvent) => {
        if (event.target !== last || event.propertyName !== 'opacity') return;
        group.removeEventListener('transitionend', settle);
        finish(group);
      };
      group.addEventListener('transitionend', settle);
    }
    first = false;
    // Everything above the line counts, so a jump that skips a group still shows it.
  }, { rootMargin: '1000000px 0px -14% 0px' });
  for (const group of groups) {
    group.dataset.reveal = 'wait';
    observer.observe(group);
  }
  reduced.addEventListener('change', () => {
    if (!reduced.matches) return;
    observer.disconnect();
    groups.forEach(finish);
  });
}
