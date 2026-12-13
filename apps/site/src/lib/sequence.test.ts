import assert from 'node:assert/strict';
import test from 'node:test';
import { createDirector, type Place } from './sequence.ts';

const VIEW = 900;
const DOCK = 100;
/** Two 300px stages, 600px apart, each filling its own 400px section. */
function page(reduced = false, ready = () => true) {
  const times = [NaN, NaN];
  const names: (string | null)[] = [];
  const stages = [1000, 1600];
  const director = createDirector(
    stages.map((_, i) => ({ length: 2, visible: .6, seek: time => { times[i] = time; }, name: 'move/' + i, ready })),
    name => names.push(name),
  );
  const state = { scroll: 0, reduced };
  const look = () => director.place({
    screen: VIEW,
    view: VIEW - DOCK,
    reduced: state.reduced,
    places: stages.map((top): Place => ({ stage: { top: top - state.scroll, bottom: top + 300 - state.scroll }, scope: { top: top - 50 - state.scroll, bottom: top + 350 - state.scroll } })),
  });
  const scroll = (to: number) => { state.scroll = to; look(); };
  const play = (seconds: number) => { for (let i = 0; i < Math.round(seconds * 50); i++) { director.advance(0.02); look(); } };
  look();
  return { director, times, names, state, scroll, play, look };
}

test('a stage takes its starting state off screen and plays once the requested 60% of it is clear of the dock', () => {
  const { director, times, scroll, play, names } = page();
  assert.deepEqual(times, [0, 0]);
  scroll(375);
  assert.equal(director.phase(0), 'armed');
  scroll(381);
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
  const { director, scroll, play } = page();
  scroll(1100); // Enough of both stages shows, the second nearer the middle.
  assert.deepEqual([director.phase(0), director.phase(1)], ['armed', 'playing']);
  scroll(1000); // The first is nearer now, but the second keeps its turn.
  assert.deepEqual([director.phase(0), director.phase(1)], ['armed', 'playing']);
  play(2.1);
  assert.deepEqual([director.phase(0), director.phase(1)], ['playing', 'done']);
});

test('one that no longer shows enough gives way to one that does', () => {
  const { director, times, scroll, play } = page();
  scroll(400);
  play(0.5);
  scroll(1190);
  assert.deepEqual([director.phase(0), director.phase(1)], ['paused', 'playing']);
  play(0.5);
  assert.ok(Math.abs(times[0] - 0.5) < 1e-6);
});

test('the terminal waits for its actions above the dock, pauses behind it and resumes in place', () => {
  let at = 0;
  const director = createDirector([{ name: 'export', length: 1, visible: 1, seek: t => { at = t; } }]);
  const place = (top: number) => {
    const stage = { top, bottom: top + 240 };
    director.place({ screen: 720, view: 627, reduced: false, places: [{ stage, scope: stage }] });
  };
  place(760);
  place(425);
  assert.equal(director.phase(0), 'armed');
  place(385);
  director.advance(.04);
  place(390);
  assert.equal(director.phase(0), 'playing');
  place(425);
  director.advance(.04);
  assert.equal(director.phase(0), 'paused');
  assert.equal(at, .04);
  place(382);
  director.advance(.04);
  assert.equal(at, .08);
});

test('a stage scrolled past without playing comes to rest off screen', () => {
  const { director, times, scroll } = page();
  scroll(200);
  scroll(80); // Seen, never enough to start, and its section still shows.
  assert.equal(director.phase(0), 'rest');
  assert.equal(times[0], 2);
  scroll(0);
  assert.equal(director.phase(0), 'armed');
});

test('a tall stage starts once it fills the clear view except for its outer 7%', () => {
  let time = NaN;
  const director = createDirector([{ length: 2, name: 'tall', seek: value => { time = value; } }]);
  const at = (top: number) => director.place({ screen: 900, view: 800, reduced: false, places: [{ stage: { top, bottom: top + 2000 }, scope: { top, bottom: top + 2000 } }] });
  at(1000);
  at(65);
  assert.equal(director.phase(0), 'armed');
  at(55);
  assert.equal(director.phase(0), 'playing');
  assert.equal(time, 0);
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

test('one that waits as it rests gets ready on screen, and is told when its turn is over', () => {
  const times: number[] = [];
  let loaded = false;
  let over = 0;
  const director = createDirector([{ length: 1, name: 'clip', anytime: true, ready: () => loaded, seek: time => times.push(time), rest: () => { over++; } }]);
  const look = (top: number) => {
    const edges = { top, bottom: top + 300 };
    director.place({ places: [{ stage: edges, scope: edges }], screen: VIEW, view: VIEW - DOCK, reduced: false });
  };
  look(200);
  assert.equal(director.phase(0), 'rest');
  loaded = true;
  look(200);
  assert.equal(director.phase(0), 'playing');
  look(-400);
  assert.deepEqual([director.phase(0), over, times.at(-1)], ['armed', 1, 0]);
});

test('one that gives way goes back to rest and does not start again this visit', () => {
  const { director, times, names, scroll, play, look } = page();
  scroll(400);
  play(0.1);
  director.drop(0);
  assert.equal(director.phase(0), 'rest');
  assert.equal(times[0], 2);
  assert.equal(names.at(-1), null);
  look();
  assert.equal(director.playing, false);
  scroll(0);
  assert.equal(director.phase(0), 'armed');
});

test('a hidden tab or a stall does not skip ahead', () => {
  const { director, times, scroll } = page();
  scroll(400);
  director.advance(-0.004); // The first frame can be dated a little before the start.
  assert.equal(times[0], 0);
  director.advance(30);
  assert.ok(times[0] < 0.1);
});
