// Slide by slide: the same five slides first as a social carousel post, then as
// bare posters.
//
// Placeholders wear bydiorama/ui (theme zero, dark): Aspekta, the ui colour
// roles and radii, and no colour of their own, so a different `theme.ui` or
// `accent` restyles every slide. `node bin/motion.mjs make
// films/post-carousel.film.mjs` writes post-carousel.film.json.
import { film, layer, scene } from '@bydiorama/motion/build';

// Theme roles also drive the dot gradients.
const R = {
  page: 'var(--m-bg-base)',
  card: 'var(--m-bg-surface)',
  well: 'var(--m-bg-sunken)',
  accent: 'var(--m-bg-accent)',
  subtle: 'var(--ui-bg-accent-subtle)',
  ink: 'var(--m-bg-inverse)',
  text: 'var(--m-text-primary)',
  muted: 'var(--m-text-muted)',
  onInk: 'var(--m-text-inverse)',
  onAccent: 'var(--m-text-on-accent)',
};

// Same square cells on the waveform and the twelve monthly samples.
// Group four lit columns then leave the fifth empty, as in columns.ts.
const data = [100, 97, 96, 98, 93, 91, 92, 88, 86, 87, 83, 82];
const change = Math.round(100 * (1 - data.at(-1) / data[0]));
const cells = (bg, html) => `<div style="width:100%;height:100%;position:relative;background:${bg}">${html}</div>`;
const darkBlue = 'oklch(from var(--m-accent) .45 calc(c * 1.85) h)';
const TRACES = cells(
  R.card,
  Array.from({ length: 60 }, (_, i) => {
    const u = i / 60,
      y = 18 - 8 * Math.sin(2 * Math.PI * u);
    const alpha = 0.72 + 0.25 * Math.cos(4 * Math.PI * u);
    return `<i style="position:absolute;left:${(10 + 80 * u).toFixed(2)}%;top:${y.toFixed(2)}%;width:1.04%;height:61.6%;opacity:${alpha.toFixed(2)};background:repeating-linear-gradient(${R.ink} 0 .95%,${R.accent} 1.35%,${darkBlue} 2.9%,transparent 3.2% 7.142857%);mask:repeating-linear-gradient(#000 0 1.32%,transparent 1.32% 1.785714%)"></i>`;
  }).join(''),
);
const CHART = cells(
  R.well,
  data
    .map((value, i) => {
      const colour = i === data.length - 1 ? R.accent : R.ink;
      const height = (68 * value) / data[0];
      return `<i style="position:absolute;bottom:14%;left:${(10 + (i * 80) / 12).toFixed(3)}%;height:${height.toFixed(2)}%;width:5.333%;background:linear-gradient(${colour},${R.accent} 45%,${darkBlue} 94%);mask-image:repeating-linear-gradient(90deg,black 0 20%,transparent 20% 25%),repeating-linear-gradient(0deg,black 0 6px,transparent 6px 8px);mask-composite:intersect"></i>`;
    })
    .join(''),
);

// The fold moves with the card. Only light the two data slides when
// face-on. The native post rig owns the turn, neighbour strips and drift.
function pass(width, hold, turn) {
  return [1, 4].map((slide) => {
    const start = slide * (hold + turn);
    return layer('scan-' + slide, 'el/box', {
      place: { x: 50, y: 50, anchor: 'center' },
      props: { fill: `radial-gradient(closest-side,white 0%,${R.accent} 29%,transparent 98%)` },
      params: { width: Math.round(width * 6.2), height: Math.round(width * 13), radius: 0 },
      style: { css: { 'mix-blend-mode': 'overlay' } },
      tracks: {
        x: [
          [start, -205],
          [start + hold - 0.12, 205, 'sine.inOut'],
        ],
        opacity: [
          [start, 0],
          [start + 0.24, 0.75],
          [start + hold - 0.4, 0.78],
          [start + hold - 0.12, 0],
        ],
      },
    });
  });
}

const page = (ground, fg, inner) =>
  `<div style="width:100%;height:100%;box-sizing:border-box;padding:8%;background:${ground};color:${fg};display:flex;flex-direction:column;justify-content:space-between;font-family:var(--m-font-body)">${inner}</div>`;
const small = (s) => `<span style="font:400 0.54em/1.3 var(--m-font-body);opacity:.72">${s}</span>`;
const head = (s, size = 1.5) =>
  `<span style="font:300 ${size}em/1.02 var(--m-font-display);letter-spacing:-0.036em">${s}</span>`;
const SLIDES = [
  page(
    R.accent,
    R.onAccent,
    `${small('Example')}${head('Data,<br>finally in<br>one place.', 1.95)}${small('Swipe →')}`,
  ),
  TRACES,
  page(R.ink, R.onInk, `${head('Reporting time fell by', 1.2)}${head(change + '%', 3.7)}`),
  page(
    R.card,
    R.text,
    `${head(`From ${data[0]} hours to ${data.at(-1)} hours a month.`, 1.14)}${small('January to December')}`,
  ),
  CHART,
];

export default film({
  title: 'Post carousel',
  size: [1080, 1350],
  fps: 30,
  poster: 0.5,
  theme: {
    ui: 'zero',
    scheme: 'dark',
    accent: '#B4C5FF',
    vars: {
      '--m-bg-base': 'light-dark(#FFFFFF, #101218)',
      '--m-bg-sunken': 'light-dark(#EEF0F8, #0C0D10)',
      '--m-bg-surface': 'light-dark(#F8F9FD, #1B1F29)',
      '--m-card-radius': 'var(--ui-radius-md)',
    },
  },
  scenes: [
    scene(
      'post',
      [
        layer('post', 'scene/post-carousel', {
          props: { slides: SLIDES, handle: 'northwind.data' },
          enter: { move: 'rise', amount: 40, duration: 0.45 },
          params: { width: 56, ratio: '4:5', chrome: 'post', hold: 1.85, turn: 0.8, angle: 72 },
        }),
        ...pass(56, 1.85, 0.8),
      ],
      {
        intent: 'A carousel post read slide by slide, the next one always waiting beside it.',
        background: 'base',
        layout: { padding: 0, justify: 'center' },
        hold: 0.6,
        out: { use: 'transition/push', duration: 0.7 },
      },
    ),
    scene(
      'posters',
      [
        layer('posters', 'scene/post-carousel', {
          props: { slides: SLIDES },
          params: { width: 62, ratio: '4:5', chrome: 'none', hold: 1.55, turn: 0.8, angle: 66 },
        }),
        ...pass(62, 1.55, 0.8),
      ],
      {
        intent: 'The same slides as bare posters.',
        background: 'sunken',
        layout: { padding: 0, justify: 'center' },
        hold: 1,
      },
    ),
  ],
});
