import { film, layer } from '@bydiorama/motion/build';
import { clamp, glow, matrix, scatter } from './light.mjs';
// Edit the three words here, including punctuation. The longest line
// sets a common size. The right edge is reserved for the light.
const words = ['Brand.', 'Product.', 'Motion.'];
const shots = [1560, 2352, 2016, 3720, 2832];
const lineWidth = (s) => [...s].reduce((n, c) => n + (/[ilI.,!]/.test(c) ? 0.32 : /[WMmw]/.test(c) ? 0.94 : 0.62), 0);
const fit = Math.min(10.4, 49 / Math.max(...words.map(lineWidth)));
const stagger = 0.08;
const duration = 0.8;

// Three folded sheets leave the same three baselines as the type blocks.
// UI fold: two harmonics, then exponential body and rim falloffs.
// The surface interference is adapted from matrix.ts lightFold.
function fold(index) {
  return matrix('fold-' + index, {
    x: 1056,
    y: 92,
    width: 768,
    height: 896,
    pitch: 10,
    size: 9,
    color: 'light-dark(var(--m-accent),color-mix(in srgb,var(--m-accent) 78%,white))',
    cell(x, y, col, row) {
      const u = x / 768,
        q = 3.75 * u,
        phase = index * 0.58;
      const crease =
        245 +
        200 * index +
        155 * Math.sin(q * (1 + 0.14 * index) + phase - 0.4) * u +
        42 * Math.sin(2.3 * q - 0.7 * index) * u -
        150 * u;
      const d = (y - crease) / 270;
      const back = Math.max(0, d);
      const body = Math.exp(-back * 2.4),
        rim = Math.exp(-back * 70);
      const weave = Math.sin(36 * u + 13 * d + 4 * Math.sin(q * 2 + phase) + phase);
      const ribs = 0.5 + 0.5 * Math.cos(39 * d - 2 * phase + q);
      const sheet =
        d < 0 ? 3 * glow(d / 0.052) : (5.15 + 2.35 * ribs * weave) * body + 3.4 * rim + 3.25 * glow((d - 0.08) / 0.037);
      const edge = clamp((1 - u) * 7) * clamp(u * 10) * clamp((896 - y) / 90) * clamp(y / 75);
      return [Math.floor(u * 12), scatter(col, row, sheet * edge, 1.3)];
    },
    keys(i) {
      const grow = stagger * index + 0.2 + 0.038 * i;
      const retract = stagger * index + duration + 0.25 + 0.042 * i;
      return [
        [0, 0],
        [grow, 0],
        [grow + 0.36, 0.43],
        [retract - 0.1, 0.28],
        [retract + 0.18, 1],
        [retract + 0.65, 0.76],
        [retract + 1.1, 0.94],
      ];
    },
  });
}

export default film({
  title: 'Craft reel: every move the runtime draws',
  size: [1920, 1080],
  fps: 60,
  poster: 11.166666666666666,
  theme: {
    ui: 'zero',
    scheme: 'dark',
    accent: '#B4C5FF',
    vars: {
      '--ui-weight-bold': '300',
      '--ui-weight-semibold': '400',
      '--m-bg-base': 'light-dark(#FFFFFF, #101218)',
      '--m-bg-sunken': 'light-dark(#EEF0F8, #0C0D10)',
      '--m-bg-surface': 'light-dark(#F8F9FD, #1B1F29)',
    },
  },
  scenes: [
    {
      id: 'open',
      intent: 'A headline placed line by line from under its own edge, over a slow colour field.',
      background: 'base',
      layers: [
        { id: 'field', use: 'texture/gradient-drift', params: { strength: 0.35, period: 12 } },
        {
          id: 'eyebrow',
          use: 'el/text',
          props: { text: 'Motion Library' },
          style: { size: 'caption', color: 'muted', font: 'mono' },
          enter: 'mask-up',
          place: { x: 8, y: 12, anchor: 'left' },
        },
        {
          id: 'title',
          use: 'type/mask-reveal',
          at: 0.15,
          props: { text: 'Motion that\nfeels designed,\nnot generated.', accent: ['designed'] },
          params: { tilt: 3 },
          style: { size: 'hero', align: 'left', weight: 300, css: { 'line-height': '1.02' } },
          place: { x: 8, y: 57, anchor: 'left' },
        },
      ],
      hold: 1.2,
      tracks: {
        scale: [
          [0, 1.03],
          [4, 1, 'linear'],
        ],
      },
      out: { use: 'transition/push', duration: 0.5, params: { direction: 'left' } },
    },
    {
      id: 'letters',
      intent: 'Display word arriving letter by letter from the centre, out of focus.',
      background: 'inverse',
      layers: [
        {
          id: 'word',
          use: 'type/char-cascade',
          props: { text: 'Kinetic' },
          params: { from: 'center', rotate: -12, scale: 0.6 },
          style: { size: 'hero', css: { 'font-size': 'calc(var(--m-u) * 16)' } },
        },
        {
          id: 'sub',
          use: 'type/tracking-in',
          at: 'word.end - 0.3',
          props: { text: 'TYPE IN MOTION' },
          style: { size: 'body', font: 'mono', color: 'inverse', css: { 'letter-spacing': '0.18em' } },
        },
      ],
      hold: 0.8,
      out: { use: 'transition/iris', duration: 0.5, params: { x: 50, y: 46 } },
    },
    {
      id: 'roller',
      intent: 'One sentence, one changing word.',
      layers: [
        {
          id: 'line',
          use: 'type/word-roller',
          props: { before: 'We make', words: ['films', 'brands', 'products', 'it move'] },
          style: { size: 'headline' },
        },
        {
          id: 'mark',
          use: 'type/scribble-highlight',
          at: 'line.end + 0.2',
          props: { text: 'Every frame drawn from time alone.', mark: ['time', 'alone'] },
          params: { kind: 'underline' },
          style: { size: 'title', color: 'secondary' },
        },
      ],
      hold: 1,
      out: { use: 'transition/cover-reveal', duration: 0.5, params: { direction: 'up', panels: 2 } },
    },
    {
      id: 'blocks',
      intent: 'Lines uncovered by retracting blocks.',
      background: 'sunken',
      layers: [
        ...words.flatMap((_, i) => fold(i)),
        layer('lines', 'type/block-reveal', {
          props: {
            text: words.join('\n'),
            accent: [
              words
                .at(-1)
                .replace(/[.!?]$/, '')
                .toLowerCase(),
            ],
          },
          params: { duration, stagger },
          style: {
            size: 'hero',
            weight: 300,
            css: { 'line-height': '1.06', 'font-size': 'calc(var(--m-u) * ' + fit + ')' },
          },
          place: { x: 31, y: 50, anchor: 'center' },
        }),
      ],
      hold: 1.5,
      out: { use: 'transition/slant-wipe', duration: 0.5 },
    },
    {
      id: 'numbers',
      intent: 'A number that rolls like a counter, beside a growing chart.',
      layout: { gap: 60 },
      layers: [
        {
          id: 'count',
          use: 'fx/odometer',
          props: { value: shots.reduce((a, b) => a + b, 0), suffix: ' frames' },
          style: { size: 'headline' },
        },
        {
          id: 'bars',
          use: 'scene/bar-chart',
          at: 0.3,
          props: { values: shots, labels: shots.map((_, i) => 'Shot ' + (i + 1)), highlight: 'Shot 4', suffix: '' },
          params: { height: 40, width: 56 },
          style: { size: 'title', css: { 'font-size': '78px' } },
        },
      ],
      hold: 1,
      out: { use: 'transition/stack-over', duration: 0.5 },
    },
    {
      id: 'line',
      intent: 'A line drawn behind a leading dot.',
      layers: [
        {
          id: 'chart',
          use: 'scene/line-chart',
          props: { values: [12, 18, 15, 24, 22, 31, 29, 42], labels: ['Jan', 'Aug'], suffix: 'k' },
          style: { size: 'title' },
        },
      ],
      hold: 0.8,
      out: { use: 'transition/curtain', duration: 0.5 },
    },
    {
      id: 'shapes',
      intent: 'Shapes turning into each other, over a breathing grid.',
      background: 'base',
      layers: [
        { id: 'grid', use: 'fx/grid-ripple', params: { opacity: 0.14, cols: 44 }, style: { color: 'muted' } },
        {
          id: 'shape',
          use: 'fx/shape-morph',
          params: { turn: 55 },
          props: { shapes: ['circle', 'squircle', 'star', 'blob'] },
        },
      ],
      hold: 0.6,
      out: { use: 'transition/dive-in', duration: 0.5 },
    },
    {
      id: 'ui',
      intent: 'A cursor travels to a button and clicks.',
      background: 'sunken',
      layers: [
        {
          id: 'button',
          use: 'el/box',
          props: { fill: 'accent' },
          params: { width: 420, height: 120, radius: 20 },
          place: { x: 50, y: 50 },
          enter: 'pop',
        },
        {
          id: 'label',
          use: 'el/text',
          at: 0.15,
          props: { text: 'Publish' },
          place: { x: 50, y: 50 },
          style: { size: 'title', color: 'on-accent' },
          enter: 'focus',
        },
        { id: 'cursor', use: 'ui/cursor-click', at: 0.4, props: { label: 'Ana' }, params: { to_x: 52, to_y: 53 } },
        {
          id: 'shine',
          use: 'type/shimmer',
          at: 1.6,
          props: { text: 'Shipped to everyone' },
          place: { x: 50, y: 70 },
          style: { size: 'title' },
          enter: 'rise',
        },
      ],
      hold: 1.2,
      out: { use: 'transition/blur-dissolve', duration: 0.5 },
    },
    {
      id: 'echo',
      intent: 'A headline with outlined copies trailing it.',
      background: 'accent',
      layers: [
        {
          id: 'head',
          use: 'type/echo',
          props: { text: 'Again' },
          params: { settle: 0.18 },
          style: { size: 'hero', css: { 'font-size': 'calc(var(--m-u) * 15)' }, color: 'on-accent', weight: 300 },
        },
      ],
      hold: 0.8,
      out: { use: 'transition/cover-reveal', duration: 0.5, params: { direction: 'left', panels: 1 } },
    },
    {
      id: 'end',
      intent: 'Mark lands, the name slides out from behind it.',
      layers: [
        {
          id: 'draw',
          use: 'fx/path-draw',
          props: { paths: ['M10 50 C 30 10, 70 10, 90 50 S 70 90, 50 70', 'M20 80 L 80 20'], viewbox: '0 0 100 100' },
          params: { width: 14, stroke: 3 },
          place: { x: 50, y: 22 },
          style: { color: 'muted' },
        },
        {
          id: 'logo',
          use: 'scene/logo-reveal',
          at: 0.4,
          params: { slide: 1.2 },
          props: { name: 'bydiorama', tagline: 'Motion, by design.' },
          style: { size: 'hero' },
        },
        { id: 'grain', use: 'texture/grain' },
      ],
      hold: '$hold_end',
    },
  ],
});
