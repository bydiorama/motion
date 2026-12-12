import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chapterProgress, chapters, HANDOVER, OPENING_SECONDS, openingTime, pinPlan, REST_SECONDS, timecode } from './opening.ts';
import { activeChapter } from './position.ts';

test('scroll scrubs from the rest frame to the last frame at the hand-over, then holds', () => {
  assert.equal(openingTime(0), REST_SECONDS);
  assert.equal(openingTime(HANDOVER), OPENING_SECONDS);
  assert.equal(openingTime(1), OPENING_SECONDS);
  assert.ok(openingTime(0.2) < openingTime(0.4));
});

test('every chapter is reached in order', () => {
  const starts = chapters.map(({ start }) => start);
  const seen = Array.from({ length: 101 }, (_, i) => chapters[activeChapter(starts, openingTime(i / 100))].id);
  assert.deepEqual([...new Set(seen)], ['open', 'blocks', 'numbers', 'shapes', 'ui', 'end']);
  assert.equal(chapterProgress(5, OPENING_SECONDS), 1);
});

test('timecode carries hundredths into seconds and minutes', () => {
  assert.deepEqual([0, 1.28, 9.999, 61.5].map(timecode), ['00:00.00', '00:01.28', '00:10.00', '01:01.50']);
});

test('the end frame closes on the next chapter without leaving a gap', () => {
  assert.deepEqual(pinPlan(900, 828, 606, false), { run: 1440, overlap: 222 });
  assert.deepEqual(pinPlan(844, 788, 820, true), { run: 788, overlap: 0 });
});
