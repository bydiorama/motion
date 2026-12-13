import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ribbon } from './matrix.ts';

for (const phone of [false, true]) {
  const width = phone ? 74 : 168;
  const height = phone ? 145 : 104;
  const preview = phone ? { x: .06, y: .5, width: .88, height: .25 } : { x: .5, y: .2, width: .48, height: .44 };
  const layout = { phone, preview, textTop: .38 };
  const draw = (t: number, idle: number, replay = 0) => {
    const data = new Uint8ClampedArray(width * height * 4);
    ribbon({ width, height, data }, layout, t, idle, replay);
    return data.filter((_, i) => i % 4 === 2);
  };

  test(`the ${width}-column field changes coverage, protecting copy and landing inside Edit`, () => {
    const a = draw(0, 0);
    const b = draw(0, 1.5);
    assert.ok(a.filter((blue, i) => (blue > 100) !== (b[i] > 100)).length > a.length * .04);
    assert.ok(b.every((blue, i) => blue === 16 || (phone ? Math.floor(i / width) < height * layout.textTop : i % width >= width * .53)));
    const end = draw(10, 1.5);
    assert.ok(end.some(blue => blue > 120));
    assert.ok(end.every((blue, i) => {
      const x = (i % width + .5) / width;
      const y = (Math.floor(i / width) + .5) / height;
      return blue === 16 || (x >= preview.x && x <= preview.x + preview.width && y >= preview.y && y <= preview.y + preview.height);
    }));
    assert.notDeepEqual(end, draw(10, 1.5, .8));
  });

  test(`the ${width}-column field seeks both ways from the same idle phase`, () => {
    const times = [0, .87, 1.85, 3.98, 5.19, 5.82, 7.03, 8.44, 10];
    const frames = times.map(t => draw(t, 125));
    for (let i = times.length - 1; i >= 0; i--) assert.deepEqual(draw(times[i], 125), frames[i]);
  });
}
