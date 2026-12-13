import assert from 'node:assert/strict';
import test from 'node:test';
import { createReel, PAUSE, type Clip } from './reel.ts';
import { createDirector } from './sequence.ts';

const EDGES = { top: 100, bottom: 500 };
const AWAY = { top: -900, bottom: -500 };

/** Three clips of 2 s on a rail, under the page's own director. */
function rail({ inView = [0, 1, 2], loaded = true } = {}) {
  let now = 0;
  const state = { inView, stays: true, hidden: false, front: 0, away: false, reduced: false };
  const moved: (string | null)[] = [];
  const clips = ['a', 'b', 'c'].map(name => {
    const clip = {
      name, length: 2, at: 0, on: false, loads: 0, ready_: loaded, failed_: false, still: true,
      load: async () => { clip.loads++; },
      ready: () => clip.ready_ && !clip.failed_,
      failed: () => clip.failed_,
      run: (on: boolean) => { clip.on = on; },
      now: () => clip.failed_ || clip.at >= 2 ? Infinity : clip.at,
      seek: (time: number) => { clip.still = time <= 0; if (time <= 0) clip.at = 0; },
      rest: () => { clip.still = true; clip.on = false; clip.at = 0; },
    };
    return clip satisfies Clip;
  });
  const reel = createReel(clips, {
    front: () => clips[state.front],
    across: () => state.inView.map(i => clips[i]),
    stays: () => state.stays,
    hidden: () => state.hidden,
    onChange: clip => moved.push(clip?.name ?? null),
    time: () => now,
  });
  const director = createDirector([{ ...reel.sequence, anytime: true }]);
  const look = () => {
    const edges = state.away ? AWAY : EDGES;
    director.place({ screen: 900, view: 800, reduced: state.reduced, places: [{ stage: edges, scope: edges }] });
  };
  const play = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 50); i++) {
      now += 0.02;
      for (const clip of clips) if (clip.on && clip.ready()) clip.at = Math.min(2, clip.at + 0.02);
      director.advance(0.02);
      look();
    }
  };
  look();
  return { clips, reel, director, state, moved, look, play };
}

test('every clip in view plays once from the left, a pause apart, and rests on its last frame', () => {
  const { clips, reel, director, moved, play } = rail();
  play(1);
  assert.ok(reel.plays(clips[0]));
  play(1.1);
  assert.deepEqual(clips.map(clip => clip.on && clip.at < 2), [false, false, false]);
  play(PAUSE);
  assert.ok(reel.plays(clips[1]));
  assert.ok(!clips[0].still && clips[0].at === 2);
  play(5);
  assert.equal(director.phase(0), 'done');
  assert.deepEqual(clips.map(clip => [clip.at, clip.still]), [[2, false], [2, false], [2, false]]);
  assert.deepEqual(moved, ['a', null, 'b', null, 'c', null]);
});

test('each next clip loads while the one before it plays', () => {
  const { clips, play } = rail();
  play(0.1);
  assert.deepEqual(clips.map(clip => clip.loads > 0), [true, true, false]);
  play(2.4);
  assert.ok(clips[2].loads > 0);
});

test('only the cards in view count, so a phone plays the one in front', () => {
  const { clips, director, play } = rail({ inView: [0] });
  play(3);
  assert.equal(director.phase(0), 'done');
  assert.deepEqual(clips.map(clip => clip.at), [2, 0, 0]);
});

test('a stop leaves the clip on its frame and ends the run; going on finishes that clip alone', () => {
  const { clips, reel, director, play } = rail();
  play(3);
  const frame = clips[1].at;
  assert.ok(frame > 0.4 && frame < 1);
  director.stop(0);
  play(2);
  assert.equal(clips[1].at, frame);
  assert.ok(!clips[1].still && !clips[1].on);
  reel.cue(clips[1]);
  director.ask(0, { goOn: true });
  assert.ok(reel.plays(clips[1]) && clips[1].at === frame);
  assert.ok(!clips[0].still, 'the one before it keeps its last frame');
  play(4);
  assert.equal(director.phase(0), 'done');
  assert.deepEqual(clips.map(clip => clip.at), [2, 2, 0]);
});

test('asking for another clip stops the one that plays, and nothing follows', () => {
  const { clips, reel, director, play } = rail();
  play(1);
  reel.cue(clips[2]);
  director.ask(0);
  assert.deepEqual(clips.map(clip => clip.on), [false, false, true]);
  assert.ok(clips[0].still);
  play(4);
  assert.deepEqual(clips.map(clip => clip.at), [0, 0, 2]);
});

test('finishing lets the clip play out and ends there', () => {
  const { clips, reel, director, play } = rail();
  play(1);
  reel.finish();
  play(3);
  assert.equal(director.phase(0), 'done');
  assert.deepEqual(clips.map(clip => clip.at), [2, 0, 0]);
});

test('once too little of the rail shows, the clip plays out and nothing follows', () => {
  const { clips, director, state, play } = rail();
  play(1);
  state.stays = false;
  play(3);
  assert.equal(director.phase(0), 'done');
  assert.deepEqual(clips.map(clip => clip.at), [2, 0, 0]);
});

test('scrolling away puts every clip back on its still', () => {
  const { clips, state, look, play } = rail();
  play(3);
  state.away = true;
  look();
  assert.ok(clips.every(clip => clip.still && !clip.on && clip.at === 0));
});

test('a hidden tab only holds the run', () => {
  const { clips, director, state, play } = rail();
  play(1);
  state.hidden = true;
  director.hold(true);
  assert.ok(!clips[0].on);
  state.hidden = false;
  director.hold(false);
  play(8);
  assert.deepEqual(clips.map(clip => clip.at), [2, 2, 2]);
});

test('a clip that cannot play is passed over, and one that never loads ends the run', () => {
  const broken = rail();
  broken.clips[1].failed_ = true;
  broken.play(6);
  assert.deepEqual(broken.clips.map(clip => clip.at), [2, 0, 2]);

  const slow = rail();
  slow.clips[1].ready_ = false;
  slow.play(7);
  assert.equal(slow.director.phase(0), 'done');
  assert.deepEqual(slow.clips.map(clip => clip.at), [2, 0, 0]);
});

test('with reduced motion nothing starts by itself, and a clip asked for can be stopped on its frame', () => {
  const { clips, reel, director, state, look, play } = rail();
  state.reduced = true;
  look();
  assert.ok(clips.every(clip => clip.still && !clip.on));
  reel.cue(clips[0]);
  director.ask(0);
  play(1);
  director.stop(0);
  play(1);
  assert.ok(!clips[0].still && clips[0].at > 0.9 && clips[0].at < 1.1);
});
