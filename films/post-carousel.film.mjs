// Slide by slide: the same five slides first as a social carousel post, then as
// bare posters.
//
// Placeholders wear bydiorama/ui (theme zero, dark): Aspekta, the ui colour
// roles and radii, and no colour of their own, so a different `theme.ui` or
// `accent` restyles every slide. `node bin/motion.mjs make
// films/post-carousel.film.mjs` writes post-carousel.film.json.
import { film, layer, scene } from '@bydiorama/motion/build';

// ui colour roles. Inline SVG reads them through style, never through fill="".
const R = {
  page: 'var(--m-bg-base)', card: 'var(--m-bg-surface)', well: 'var(--m-bg-sunken)',
  accent: 'var(--m-bg-accent)', subtle: 'var(--ui-bg-accent-subtle)', ink: 'var(--m-bg-inverse)',
  text: 'var(--m-text-primary)', muted: 'var(--m-text-muted)', onInk: 'var(--m-text-inverse)', onAccent: 'var(--m-text-on-accent)',
};

const art = (ground, body) => `<svg viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid slice" style="position:absolute;inset:0;width:100%;height:100%;display:block"><rect width="800" height="1000" style="fill:${ground}"/>${body}</svg>`;
const f = (c) => `style="fill:${c}"`;
// A stack of separate traces, then the same samples gathered onto one axis.
const bars = (values) => values.map((value, i) =>
  `<rect x="${96 + 52 * i}" y="${860 - value}" width="40" height="${value}" ${f(i === values.length - 1 ? R.accent : R.ink)}/>`).join('');
const TRACES = art(R.card, Array.from({ length: 14 }, (_, i) =>
  `<path d="M80 ${180 + i * 44} q160 -160 320 0 t320 0" fill="none" stroke-width="8" style="stroke:${i % 4 ? R.accent : R.ink}"/>`).join(''));
const CHART = art(R.well, bars([90, 160, 150, 260, 200, 320, 420, 400, 460, 580, 530, 710]));

const page = (ground, fg, inner) => `<div style="width:100%;height:100%;box-sizing:border-box;padding:8%;background:${ground};color:${fg};display:flex;flex-direction:column;justify-content:space-between;font-family:var(--m-font-body)">${inner}</div>`;
const small = (s) => `<span style="font:400 0.54em/1.3 var(--m-font-body);opacity:.72">${s}</span>`;
const head = (s, size = 1.5) => `<span style="font:300 ${size}em/1.02 var(--m-font-display);letter-spacing:-0.036em">${s}</span>`;
const SLIDES = [
  page(R.accent, R.onAccent, `${small('Case study')}${head('Data,<br>finally in<br>one place.', 1.95)}${small('Swipe →')}`),
  TRACES,
  page(R.ink, R.onInk, `${head('Reporting time fell by', 1.2)}${head('18%', 3.7)}`),
  page(R.card, R.text, `${head('<span style="color:var(--m-accent)">“</span>It replaced four tools and a weekly spreadsheet.”', 0.98)}${small('Head of operations')}`),
  CHART,
];

export default film({
  title: 'Post carousel', size: [1080, 1350], fps: 30, poster: 0.5,
  theme: {
    ui: 'zero', scheme: 'dark', accent: '#B4C5FF',
    vars: {
      '--m-bg-base': 'light-dark(#FFFFFF, #101218)', '--m-bg-sunken': 'light-dark(#EEF0F8, #0C0D10)',
      '--m-bg-surface': 'light-dark(#F8F9FD, #1B1F29)', '--m-card-radius': 'var(--ui-radius-md)',
    },
  },
  scenes: [
    scene('post', [
      layer('post', 'scene/post-carousel', {
        props: { slides: SLIDES, handle: 'northwind.data' },
        enter: { move: 'rise', amount: 40, duration: 0.45 },
        params: { width: 56, ratio: '4:5', chrome: 'post', hold: 1.85, turn: 0.65, angle: 72 },
      }),
    ], { intent: 'A carousel post read slide by slide, the next one always waiting beside it.', background: 'base', layout: { padding: 0, justify: 'center' }, hold: 0.6, out: { use: 'transition/push', duration: 0.7 } }),
    scene('posters', [
      layer('posters', 'scene/post-carousel', {
        props: { slides: SLIDES },
        params: { width: 62, ratio: '4:5', chrome: 'none', hold: 1.55, turn: 0.65, angle: 66 },
      }),
    ], { intent: 'The same slides as bare posters.', background: 'sunken', layout: { padding: 0, justify: 'center' }, hold: 1 }),
  ],
});
