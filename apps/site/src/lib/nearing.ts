/**
 * Runs `start` once, when `target` is half a screen away or the visitor is already past it.
 *
 * The watched area has no upper end, so a target above the screen is inside it. An observer reports
 * only a change, and a jump from before the target to after it would otherwise change nothing.
 */
export function onNearing(target: Element, start: () => void) {
  let started = false;
  const observer = new IntersectionObserver(entries => {
    // A fast jump can deliver the place before it and the place after it together.
    if (started || !entries.some(({ isIntersecting }) => isIntersecting)) return;
    started = true;
    observer.disconnect();
    start();
  }, { rootMargin: '1000000px 0px 50%' });
  observer.observe(target);
}
