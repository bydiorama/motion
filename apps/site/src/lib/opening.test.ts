import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveFilm } from '../../../../src/film/resolve.ts';
import { beat, chapters, choices, EDIT, introFilm, OPENING_SECONDS, timecode } from './opening.ts';
import { activeChapter } from './position.ts';

test('the six storyboard cues select the same chapters in either direction', () => {
  const starts = chapters.map(({ start }) => start);
  const at = (time: number) => chapters[activeChapter(starts, time)].id;
  const times = [0, 1.85, 3.98, 5.82, 7.03, EDIT, OPENING_SECONDS];
  const labels = ['Intro', 'Brief', 'Source', 'Echo', 'Title', 'Edit', 'Edit'];
  assert.deepEqual(times.map(at), labels);
  assert.deepEqual(times.reverse().map(at), labels.reverse());
});

test('each copy choice makes one valid echo layer with 80ms lag', () => {
  assert.deepEqual(introFilm(), introFilm(4));
  for (const copies of choices) {
    const result = resolveFilm(introFilm(copies));
    assert.ok(result.ok && result.timeline, JSON.stringify(result.issues));
    const [scene] = result.timeline.scenes;
    assert.equal(scene.layers.length, 1);
    const [layer] = scene.layers;
    assert.equal(layer.use, 'type/echo');
    assert.equal(layer.props.text, 'Motion');
    assert.equal(layer.params.copies, copies);
    assert.equal(layer.params.lag, .08);
    assert.ok(Math.abs(layer.duration - (1.2 + copies * .08)) < .00001);
  }
});

test('a beat holds still on either side of its interval', () => {
  assert.deepEqual([0, 2, 3, 4, 6].map(t => beat(t, 2, 4)), [0, 0, .5, 1, 1]);
});

test('timecode carries hundredths into seconds and minutes', () => {
  assert.deepEqual([0, 1.85, 9.999, 61.5].map(timecode), ['00:00.00', '00:01.85', '00:10.00', '01:01.50']);
});
