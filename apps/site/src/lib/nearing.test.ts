import assert from 'node:assert/strict';
import test from 'node:test';
import { onNearing } from './nearing.ts';

const SCREEN = 900;
const HEIGHT = 1100;
const px = (length: string) => parseFloat(length) * (length.endsWith('%') ? SCREEN / 100 : 1);

/** Films on a screen, watched as a browser does it: the first place is reported, then each change. */
function page() {
  let starts = 0;
  let notify: (entries: unknown[]) => void = () => {};
  let area = [0, 0];
  let connected = true;
  let before: boolean | null = null;
  globalThis.IntersectionObserver = class {
    constructor(callback: (entries: unknown[]) => void, { rootMargin = '0px' } = {}) {
      notify = callback;
      const [top, , bottom = top] = rootMargin.split(' ');
      area = [-px(top), SCREEN + px(bottom)];
    }
    observe() {}
    disconnect() { connected = false; }
  } as unknown as typeof IntersectionObserver;
  const place = (top: number) => ({ isIntersecting: top <= area[1] && top + HEIGHT >= area[0], boundingClientRect: { top } });
  onNearing({} as Element, () => { starts++; });
  return {
    /** Where Films was at each look, reported in one batch. */
    batch(...tops: number[]) { notify(tops.map(place)); },
    /** A look at each place in turn, with a report only where something changed. */
    scroll(...tops: number[]) {
      for (const entry of tops.map(place)) {
        if (connected && entry.isIntersecting !== before) notify([entry]);
        before = entry.isIntersecting;
      }
    },
    get starts() { return starts; },
    get connected() { return connected; },
  };
}

test('starts when one batch holds the place before a jump and Films in view', () => {
  const films = page();
  films.batch(1604, 0);
  assert.equal(films.starts, 1);
});

test('starts when one batch holds the place before a jump and Films already passed', () => {
  const films = page();
  films.batch(1604, -5000);
  assert.equal(films.starts, 1);
});

test('starts after a jump past Films that never had it on the screen', () => {
  const films = page();
  films.scroll(1604);
  assert.equal(films.starts, 0);
  films.scroll(-5000);
  assert.equal(films.starts, 1);
});

test('waits until Films is half a screen away', () => {
  const films = page();
  films.scroll(1604, 1400);
  assert.equal(films.starts, 0);
  films.scroll(1340);
  assert.equal(films.starts, 1);
});

test('starts once', () => {
  const films = page();
  films.batch(0, -5000);
  films.batch(1604, 0);
  assert.equal(films.starts, 1);
  assert.equal(films.connected, false);
});
