import assert from 'node:assert/strict';
import { test } from 'node:test';
import { columnGroup } from './columns.ts';

for (const [name, coverage] of [['Styles', 1], ['Stories', 54 / 62]] as const) {
  test(`${name} keeps seven equal bars, six empty cells and a centred frame on resize`, () => {
    const fit = columnGroup(7, coverage);
    for (const pitch of [5, 6, 8, 11]) {
      for (let width = 270; width <= 800; width++) {
        const span = width / pitch;
        const grid = fit(span);
        const cells = Array.from({ length: Math.ceil(span) }, (_, col) => grid.index(col));
        const first = cells.indexOf(0);
        const last = cells.lastIndexOf(6);
        const bar = cells.filter(i => i === 0).length;
        assert.ok(bar > 0 && last + 1 <= span);
        assert.ok(Math.abs(first - (span - last - 1)) <= 1);
        for (let i = 0; i < 7; i++) {
          const start = first + i * (bar + 1);
          assert.equal(grid.marker(i, 0), start);
          assert.equal(grid.marker(i, 1), start + bar - 1);
          assert.ok(cells.slice(start, start + bar).every(value => value === i));
          if (i < 6) assert.equal(cells[start + bar], -1);
        }
      }
    }
  });
}
