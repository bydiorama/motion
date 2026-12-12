import assert from 'node:assert/strict';
import test from 'node:test';
import { arrived, bandCentre, MIX, REACH, SLOPE, threshold, tileLevel } from './band.ts';

const cells = Array.from({ length: 16 }, (_, i) => threshold(i & 3, i >> 2));

test('the new ground is whole on the right of the band and absent on the left', () => {
  assert.ok(cells.every(at => arrived(MIX, at) && !arrived(-MIX, at)));
  assert.equal(cells.filter(at => arrived(0, at)).length, 8);
});

test('tiles are strongest at the centre and gone past its reach', () => {
  const lit = (distance: number) => cells.filter(at => tileLevel(distance, at)).length;
  assert.equal(lit(0), 13);
  assert.ok(lit(5) < lit(0) && lit(10) < lit(5) && lit(10) > 0);
  assert.equal(lit(REACH + 1) + lit(-REACH - 1), 0);
  assert.equal(tileLevel(0, 0), 4);
  assert.equal(tileLevel(10, 0), 1);
});

test('a sweep starts and ends with the band off the frame', () => {
  const columns = 111;
  const rows = 66;
  const bottom = (SLOPE * rows) / 2;
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9);
  near(bandCentre(0, columns, rows) - bottom, columns + REACH);
  near(bandCentre(1, columns, rows) + bottom, -REACH);
});
