import assert from 'node:assert/strict';
import test from 'node:test';
import { createDirector, type Place } from './sequence.ts';

const VIEW = 900;
/** Two 300px stages, 600px apart, each filling its own 400px section. */
function page(reduced = false, ready = () => true) {
  const times = [NaN, NaN];
  const names: (string | null)[] = [];
  const stages = [1000, 1600];
  const director = createDirector(
    stages.map((_, i) => ({ length: 2, seek: time => { times[i] = time; }, name: 'move/' + i, ready })),
    name => names.push(name),
  );
  const state = { scroll: 0, reduced };
  const look = () => director.place({
    view: VIEW,
    reduced: state.reduced,
    places: stages.map((top): Place => ({ stage: { top: top - state.scroll, bottom: top + 300 - state.scroll }, scope: { top: top - 50 - state.scroll, bottom: top + 350 - state.scroll } })),
  });
  const scroll = (to: number) => { state.scroll = to; look(); };
  const play = (seconds: number) => { for (let i = 0; i < Math.round(seconds * 50); i++) { director.advance(0.02); look(); } };
  look();
  return { director, times, names, state, scroll, play, look };
}

test('a stage takes its starting state off screen and plays from a third in view', () => {
  const { director, times, scroll, play, names } = page();
  assert.deepEqual(times, [0, 0]);
  scroll(190);
  assert.equal(director.phase(0), 'armed');
  scroll(201);
  assert.equal(director.phase(0), 'playing');
  play(1);
  assert.ok(Math.abs(times[0] - 1) < 1e-6);
  play(1.1);
  assert.equal(director.phase(0), 'done');
  assert.equal(times[0], 2);
  assert.deepEqual(names, ['move/0', null]);
});

test('it plays once a visit, and again only after its whole section has left', () => {
  const { director, times, scroll, play } = page();
  scroll(400);
  play(2.1);
  scroll(80); // The stage is out of view; its section still shows.
  assert.equal(director.phase(0), 'rest');
  scroll(400);
  assert.equal(director.phase(0), 'rest');
  assert.equal(times[0], 2);
  scroll(0);
  assert.equal(director.phase(0), 'armed');
  assert.equal(times[0], 0);
});

test('only the one nearest the middle plays; the other waits its turn', () => {
  const { director, times, scroll, play } = page();
  scroll(300);
  play(0.5);
  scroll(1050); // Both stages are on screen, the second nearer the middle.
  assert.deepEqual([director.phase(0), director.phase(1)], ['paused', 'playing']);
  play(0.5);
  assert.ok(Math.abs(times[0] - 0.5) < 1e-6);
  play(3.2);
  assert.deepEqual([director.phase(0), director.phase(1)], ['done', 'done']);
});

test('scrolling away stops it and puts it back to its start', () => {
  const { director, times, scroll, play } = page();
  scroll(400);
  play(0.5);
  scroll(0);
  assert.equal(director.phase(0), 'armed');
  assert.equal(director.playing, false);
  assert.equal(times[0], 0);
});

test('using a control settles the stage and it stays the visitor’s', () => {
  const { director, times, names, scroll, play } = page();
  scroll(400);
  play(0.5);
  director.take(0);
  assert.equal(times[0], 2);
  assert.equal(names.at(-1), null);
  scroll(0);
  scroll(400);
  assert.equal(director.playing, false);
  assert.equal(times[0], 2);
});

test('reduced motion never leaves the resting frame, and jumps to it mid-sequence', () => {
  const still = page(true);
  still.scroll(400);
  still.play(1);
  assert.deepEqual(still.times, [NaN, NaN]);
  const { director, times, state, scroll, play, look } = page();
  scroll(400);
  play(0.5);
  state.reduced = true;
  look();
  assert.deepEqual(times, [2, 2]);
  assert.equal(director.playing, false);
});

test('a stage whose film is still loading keeps its resting frame', () => {
  let loaded = false;
  const { director, times, scroll, look } = page(false, () => loaded);
  scroll(400);
  assert.equal(director.phase(0), 'rest');
  assert.ok(Number.isNaN(times[0]));
  loaded = true;
  look();
  assert.equal(director.phase(0), 'rest');
  scroll(0);
  assert.equal(director.phase(0), 'armed');
});

test('what the visitor asks for plays first, from the start, even with reduced motion', () => {
  const { director, times, scroll, play } = page(true);
  scroll(400);
  director.ask(0);
  play(1);
  assert.equal(director.phase(0), 'playing');
  assert.ok(Math.abs(times[0] - 1) < 1e-6);
  play(1.1);
  assert.equal(director.phase(0), 'rest');
  assert.equal(times[0], 2);
});

test('a hidden tab or a stall does not skip ahead', () => {
  const { director, times, scroll } = page();
  scroll(400);
  director.advance(30);
  assert.ok(times[0] < 0.1);
});
