import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activeChapter, nearestSnap, readingProgress, spread } from './position.ts';

test('handoff progress clamps both ways and is reversible', () => {
  const values = [0, 72, 152, 232, 900, 152, 0].map(y => readingProgress(y, 72, 232));
  assert.deepEqual(values, [0, 0, 0.5, 1, 1, 0.5, 0]);
  assert.equal(readingProgress(72, 72, 72), 0);
});

test('rail picks a real snap point with unequal poster widths', () => {
  const snaps = [0, 466, 799, 1265];
  assert.deepEqual([0, 460, 750, 1250, 1265].map(x => nearestSnap(snaps, x)), [0, 1, 2, 3, 3]);
});

test('ruler labels keep their place unless they would touch', () => {
  assert.deepEqual(spread([0, 0.25, 0.5], 0.125), [0, 0.25, 0.5]);
  assert.deepEqual(spread([0, 0.0625, 0.96875], 0.125), [0, 0.125, 0.875]);
});

test('chapter selection updates on both sides of each section', () => {
  assert.deepEqual([0, 359, 360, 1400, 459, 0].map(x => activeChapter([0, 360, 1000], x)), [0, 0, 1, 2, 1, 0]);
});
