import { film, layer } from '@bydiorama/motion/build';
import { clamp, glow, matrix, scatter } from './light.mjs';
// The same three positions drive the native pin rig and the connecting signal.
const points = [30, 70, 66, 52, 54, 82];
const lit = 'color-mix(in srgb,var(--m-bg-accent) 78%,white)';
// Noise converges on a parabolic horizon. Rise's edge, halo and narrow
// core remain in the lower third, with the caption on a quiet field.
const signal = matrix('signal', {
  x: 0,
  y: 956,
  width: 1080,
  height: 394,
  pitch: 10,
  size: 8,
  color: 'var(--m-accent)',
  cell(x, y, col, row) {
    const u = x / 1080 - 0.36;
    const edge = 110 + 850 * u * u + 27 * Math.sin(3.1 * u) + 12 * Math.sin(6 * u);
    const d = (y - edge) / 480;
    const power = 4.5 * Math.exp(-Math.abs(d) / 0.028) + 3.6 * glow(d / 0.174) + 2 * glow((d - 0.105) / 0.032);
    return [Math.floor(x / 54), scatter(col, row, power * clamp(y / 60), 1.32)];
  },
  keys(i) {
    const t = 0.28 + 0.058 * i;
    return [
      [t - 0.2, 0],
      [t + 0.36, 0.96],
      [t + 0.74, 0.48],
      [2.25, 0.84],
      [2.9, 0.65],
    ];
  },
});
const reflection = [
  layer('lift-light', 'el/box', {
    props: { fill: 'radial-gradient(closest-side,color-mix(in srgb,var(--m-accent) 36%,transparent),transparent)' },
    params: { width: 720, height: 220, radius: 0 },
    place: { x: 50, y: 84 },
    tracks: {
      opacity: [
        [0.7, 0],
        [1.55, 1],
        [2.9, 0.47],
      ],
      y: [
        [0.7, 45],
        [1.6, 0],
      ],
    },
  }),
];
// Pulse along each segment between landings. Fade before the next
// label's stem and extinguish the core after the connection.
const route = [0, 1].flatMap((n) => {
  const [x0, y0, x1, y1] = points.slice(2 * n, 2 * n + 4).map((v, i) => v * (i % 2 ? 13.5 : 10.8));
  const dx = x1 - x0,
    dy = y1 - y0,
    len = Math.hypot(dx, dy);
  return matrix('link-' + n, {
    x: 252,
    y: 648,
    width: 684,
    height: 528,
    pitch: 8,
    size: 6,
    color: lit,
    cell(i, j, col, row) {
      const x = i + 252 - x0,
        y = j + 648 - y0;
      const u = n === 1 ? y / dy : (x * dx + y * dy) / (len * len);
      if (u < 0 || u > 1) return;
      const d =
        n === 1 ? x - dx * u - 205 * Math.sin(Math.PI * u) : (x * dy - y * dx) / len - 39 * Math.sin(Math.PI * u);
      const clear = n === 1 ? 0.8 : 1;
      return [Math.round(u * 10), scatter(col, row, (5.7 * glow(d / 7) + 2.35 * glow(d / 28)) * clear)];
    },
    keys(i) {
      const t = 0.75 + n * 0.38 + i * 0.055;
      return [
        [t - 0.17, 0],
        [t + 0.08, 0.89],
        [t + 0.56, 0.29],
        [2.7, 0.34],
      ];
    },
  });
});

export default film({
  title: 'Signal reel: depth, camera and light',
  size: [1080, 1350],
  fps: 60,
  poster: 2.6,
  seed: 7,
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
  tokens: { hold: 0.6 },
  scenes: [
    {
      id: 'noise',
      intent: 'The film does what it says: static settles into a calm grid while the line fills.',
      background: '#08090B',
      layout: { padding: 96 },
      layers: [
        { id: 'field', use: 'texture/signal-field', enter: { move: 'fade', duration: 0.8, ease: 'smooth' } },
        {
          id: 'line',
          use: 'type/fill-text',
          at: 0.3,
          props: { text: 'Motion that turns noise into a clear signal.', accent: ['signal'] },
          params: { duration: 1.7 },
          style: { size: 'hero', weight: 300, width: 78, align: 'left', css: { 'line-height': '1.06' } },
          place: { x: 9, y: 43, anchor: 'left' },
        },
        ...signal,
      ],
      hold: 1.4,
      tracks: {
        scale: [
          [0, 1.04],
          [3.6, 1, 'linear'],
        ],
      },
      out: { use: 'transition/dive-in', duration: 0.5, params: { pace: 'glide', scale_to: 4, y: 52 } },
    },
    {
      id: 'window',
      intent: 'A page turns into perspective and lifts the one part that matters.',
      background: '#08090B',
      layout: { gap: 72, padding: 80 },
      layers: [
        {
          id: 'caption',
          use: 'type/mask-reveal',
          at: 0.5,
          props: { text: 'Every part lifts\nfrom its own page.', accent: ['lifts'] },
          style: { size: 'headline', weight: 300 },
        },
        ...reflection,
        {
          id: 'browser',
          style: { css: { '--m-accent': lit } },
          use: 'rig/browser-window',
          props: { url: 'signal.example', lift: [36, 54, 28, 38] },
          params: { width: 92, aspect: 0.75, tilt: -26, pitch: 12, move: 1.1, lift: 150 },
        },
      ],
      hold: 2.2,
      out: { use: 'transition/camera-travel', duration: 0.5, params: { direction: 'down', pull: 0.34, tilt: 16 } },
    },
    {
      id: 'features',
      intent:
        'The camera lands on the features at an angle, tabs stepped like stairs; the open tab slides through them as the view turns square.',
      background: '#0C0D10',
      layout: { gap: 64, padding: 80 },
      layers: [
        {
          id: 'caption',
          use: 'type/fill-text',
          at: 0.2,
          props: { text: 'Six capabilities.\nOne open at a time.', accent: ['open'] },
          params: { duration: 1.2 },
          style: { size: 'title', weight: 300, css: { 'font-size': 'calc(var(--m-u) * 5)', 'line-height': '1.15' } },
        },
        {
          id: 'tabs',
          style: { css: { '--m-accent': lit } },
          use: 'rig/tab-stack',
          props: {
            items: ['Monitoring', 'Detection', 'Narrative mapping', 'Source tracing', 'Alerts', 'Reporting'],
            details: [
              'Every channel, watched continuously.',
              'Unusual activity, flagged the moment it starts.',
              'How a story spreads, and who carries it.',
              'Where it began, account by account.',
              'The right people, told at the right time.',
              'A brief that is ready when you are: what happened, where it came from and what to do next.',
            ],
          },
          params: {
            width: 84,
            path: 'out',
            tilt: -20,
            pitch: 14,
            roll: -1.5,
            zoom: 0.88,
            move: 1.7,
            slide_at: 0.9,
            slide: 1.8,
            stack: 30,
            pop: 50,
          },
        },
      ],
      hold: 1.3,
      out: { use: 'transition/whip-pan', duration: 0.5, params: { direction: 'left' } },
    },
    {
      id: 'world',
      intent: 'A chip brakes in with motion blur along its path: sharp the moment it stops.',
      background: '#0C0D10',
      layout: { gap: 56, padding: 96 },
      layers: [
        { id: 'ground', use: 'fx/grid-ripple', params: { cols: 40, opacity: 0.14, pulse: 0.2 } },
        {
          id: 'chip',
          use: 'el/text',
          at: 0.15,
          props: { text: 'MOTION BLUR' },
          style: { size: 'caption', font: 'mono', color: 'accent' },
          enter: { move: 'slide-left', amount: 900, duration: 0.7, ease: 'expo.out' },
          motionBlur: true,
        },
        {
          id: 'line',
          use: 'type/fill-text',
          at: 0.35,
          props: { text: 'Blur follows speed,\nalong the path only.', accent: ['speed'] },
          params: { duration: 1.5 },
          style: { size: 'headline', weight: 300, css: { 'font-size': 'calc(var(--m-u) * 8)' } },
        },
      ],
      hold: 1.2,
      out: { use: 'transition/push', duration: 0.5, params: { direction: 'up' } },
    },
    {
      id: 'places',
      intent: 'Events found where they start: markers land, ripple together, raise their cards.',
      background: '#08090B',
      layout: { justify: 'start', padding: 96 },
      layers: [
        { id: 'ground', use: 'fx/grid-ripple', params: { cols: 30, size: 0.16, opacity: 0.3, pulse: 0.15 } },
        {
          id: 'title',
          use: 'type/mask-reveal',
          at: 0.1,
          props: { text: 'Signals, found\nwhere they start.' },
          style: { size: 'headline', weight: 300, align: 'left' },
          place: { x: 9, y: 18, anchor: 'left' },
        },
        ...route,
        {
          id: 'pins',
          use: 'fx/pin-drop',
          at: 0.5,
          props: { points: points, labels: ['Spike in mentions', 'New narrative', 'Coordinated accounts'] },
        },
      ],
      hold: 1.4,
      out: { use: 'transition/signal-wipe', duration: 0.5 },
    },
    {
      id: 'tiles',
      intent: 'Panels in depth come apart and fly out past the camera, front first.',
      background: '#08090B',
      layers: [
        {
          id: 'back-a',
          use: 'el/box',
          props: { fill: '#1A1D24' },
          params: { width: 520, height: 340, radius: 22 },
          place: { x: 30, y: 26 },
          enter: 'focus',
        },
        {
          id: 'back-b',
          use: 'el/box',
          props: { fill: '#1A1D24' },
          params: { width: 520, height: 340, radius: 22 },
          place: { x: 72, y: 74 },
          at: 0.1,
          enter: 'focus',
        },
        {
          id: 'mid',
          use: 'el/box',
          props: { fill: '#23262D' },
          params: { width: 560, height: 360, radius: 22 },
          place: { x: 68, y: 30 },
          at: 0.2,
          enter: 'focus',
        },
        {
          id: 'front',
          use: 'el/box',
          props: { fill: 'accent' },
          params: { width: 640, height: 400, radius: 24 },
          place: { x: 44, y: 56 },
          at: 0.3,
          enter: 'zoom',
        },
        {
          id: 'label',
          use: 'type/mask-reveal',
          at: 0.6,
          props: { text: 'Out of the way.' },
          style: { size: 'headline', color: 'on-accent' },
          place: { x: 44, y: 56 },
        },
      ],
      hold: 0.8,
      out: { use: 'transition/fly-past', duration: 0.5 },
    },
    {
      id: 'end',
      intent: 'The lockup alone, at rest: the poster.',
      background: '#08090B',
      layers: [
        { id: 'logo', use: 'scene/logo-reveal', at: 0.3, props: { name: 'bydiorama' }, style: { size: 'headline' } },
        { id: 'grain', use: 'texture/grain', params: { amount: 0.05 } },
      ],
      hold: '$hold_end',
    },
  ],
});
