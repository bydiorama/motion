import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveEase } from '../../core/ease.ts';
import { DEFAULT_TOKENS } from '../../tokens.ts';
import { echo } from './echo.ts';

// Record the declarations the primitive gives its spans, without a browser dependency in pnpm verify.
function mount(copies: number) {
  type Span = { style: Record<string, string> };
  const children: Span[] = [];
  const host = {
    style: {},
    ownerDocument: { createElement: () => ({
      style: { setProperty(key: string, value: string) { Object.assign(this, { [key]: value }); } },
      setAttribute() {},
    }) },
    appendChild(child: Span) { children.push(child); },
  };
  const params = Object.fromEntries(Object.entries(echo.params).map(([name, spec]) => [name, spec.default]));
  const instance = echo.build(host as unknown as HTMLElement, { text: 'Motion' }, { ...params, copies, lag: .08 }, {
    tokens: DEFAULT_TOKENS, seed: 1, size: [1920, 1080], fps: 60, ease: resolveEase, easeOverrides: {}, slots: {},
  });
  return { children, instance };
}

test('echo leaves the theme colour available to currentColor, hollowing only the fill', () => {
  const { children, instance } = mount(6);
  instance.seek(.4);
  for (const { style } of children.slice(0, -1)) {
    assert.equal(style.color, undefined);
    assert.equal(style['-webkit-text-fill-color'], 'transparent');
    assert.equal(style['-webkit-text-stroke'], '0.018em currentColor');
  }
  assert.equal(children.at(-1)!.style['-webkit-text-fill-color'], undefined);
});

test('each outline leads the next by the given lag, then the solid title holds alone', () => {
  for (const copies of [3, 4, 5, 6]) {
    const { children, instance } = mount(copies);
    assert.equal(children.length, copies + 1);
    children.forEach(({ style }, i) => {
      instance.seek(i * .08);
      assert.equal(Number(style.opacity), 0);
      instance.seek(i * .08 + .005);
      assert.ok(Number(style.opacity) > 0);
    });
    instance.seek(2);
    assert.deepEqual(children.map(child => Number(child.style.opacity)), [...Array(copies).fill(0), 1]);
  }
});
