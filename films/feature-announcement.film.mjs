import { film, layer } from '@bydiorama/motion/build';
import { glow, matrix, scatter } from './light.mjs';
// Gather daylight into the original three diagonal panes. UI fold's
// broad exponential and bright rim are measured from each hard crease.
const blue = 'var(--m-accent)';
const folds = matrix('daylight', {
  x: 1182,
  y: 212,
  width: 592,
  height: 656,
  pitch: 10,
  size: 9,
  color: blue,
  cell(x, y, col, row) {
    const k = x + y * 0.466,
      d = (170 - (k % 170)) / 170;
    const power = 6.9 * Math.exp(-2.4 * d) + 2.4 * Math.exp(-70 * d);
    return [Math.floor(k / 48), scatter(col, row, power, 0.7)];
  },
  keys(i) {
    const t = 0.14 + i * 0.047;
    return [
      [t - 0.14, 0],
      [t + 0.26, 0.95],
      [t + 0.64, 0.66],
      [t + 1.25, 1],
      [t + 1.65, 0.8],
    ];
  },
});
// Each column is one hour. All three rows must be clear in the
// chosen column. The answer is generated from the same five hours.
const hours = [
  [1, 1, 0],
  [1, 0, 1],
  [0, 0, 0],
  [0, 1, 1],
  [1, 1, 0],
];
const slot = hours.findIndex((rows) => rows.every((v) => !v));
if (slot < 0) throw new Error('Give all three teams at least one free hour in common.');
const hour = 9 + slot;
const availability = matrix('availability', {
  x: 320,
  y: 674,
  width: 708,
  height: 164,
  pitch: 12,
  size: 10,
  color: blue,
  cell(i, j, col, row) {
    const column = Math.floor(col / 12),
      lane = Math.floor(row / 5);
    if (col % 12 === 11 || row % 5 === 4) return;
    const open = slot === column;
    const level = open ? 0.92 : hours[column][lane] ? 0.32 : 0.075;
    return [column, level * (open ? 1 : 0.75 + 0.25 * glow(((col % 12) - 8) / 4))];
  },
  keys(column) {
    const t = 1.4 + column * 0.09;
    return [
      [t, 0],
      [t + 0.25, 0.82],
      [2.12, column === slot ? 0.12 : 0.66],
      [2.42, 1],
    ];
  },
});
const answer = [
  ...availability,
  layer('hour', 'el/text', {
    at: 2.08,
    props: { text: `Tue ${hour}–${hour + 1}` },
    place: { x: 68, y: 69, anchor: 'center' },
    enter: { move: 'mask-up', duration: 0.34 },
    style: { size: 'headline', color: 'accent', weight: 300, css: { 'font-size': '98px' } },
  }),
  ...hours.map((_, i) =>
    layer('tick-' + i, 'el/text', {
      at: 1.55 + i * 0.09,
      props: { text: String(i + 9).padStart(2, '0') },
      place: { x: 385 + i * 144, y: 878, unit: 'px', anchor: 'center' },
      style: { size: 'body', color: i === slot ? 'accent' : 'secondary' },
      enter: { move: 'fade', duration: 0.24 },
    }),
  ),
];

export default film({
  title: 'Feature announcement: a shared calendar',
  size: [1920, 1080],
  fps: 60,
  narrative: 'narrative/feature-announcement',
  style: 'style/clean-explainer',
  poster: 2.2,
  theme: {
    ui: 'zero',
    scheme: 'light',
    accent: '#2440F0',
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
      id: 'headline',
      intent: 'Say the news in one line.',
      uses: ['scene/kinetic-headline', 'type/word-build'],
      layers: [
        ...folds,
        {
          id: 'eyebrow',
          use: 'el/text',
          props: { text: 'New this week' },
          style: { size: 'caption', color: 'muted', font: 'mono', align: 'left' },
          enter: 'fade',
          place: { x: 7, y: 19, anchor: 'left' },
        },
        {
          id: 'title',
          use: 'type/word-build',
          at: 0.3,
          props: { text: 'Meet the new\nshared calendar', accent: ['calendar'] },
          style: { size: 'headline', width: 52, align: 'left', css: { 'font-size': 'calc(var(--m-u) * 6.35)' } },
          place: { x: 7, y: 47, anchor: 'left' },
        },
        {
          id: 'sub',
          use: 'el/text',
          at: 'title.end + 0.1',
          props: { text: 'One schedule for every team.' },
          style: { size: 'title', color: 'muted', align: 'left' },
          enter: { move: 'rise', amount: 24 },
          place: { x: 7, y: 74, anchor: 'left' },
        },
      ],
      hold: 0.9,
      out: { use: 'transition/blur-dissolve' },
    },
    {
      id: 'stat',
      intent: 'One number that proves it.',
      uses: ['scene/stat-with-evidence', 'fx/counter-roll', 'type/accent-number'],
      background: 'sunken',
      layers: [
        {
          id: 'number',
          use: 'fx/counter-roll',
          at: 0.3,
          props: { value: 12 },
          style: { size: 'hero', color: 'accent', css: { 'font-size': 'calc(var(--m-u) * 22)' } },
        },
        {
          id: 'label',
          use: 'el/text',
          at: 'number.start + 0.25',
          props: { text: 'teams, one schedule' },
          style: { size: 'title' },
          enter: { move: 'rise', amount: 24 },
        },
      ],
      hold: 1.0,
      out: { use: 'transition/step-wipe' },
    },
    {
      id: 'prompt',
      intent: 'Type the request and highlight the first shared hour.',
      uses: ['scene/zoomed-ui', 'ui/prompt-typing'],
      layers: [
        ...answer,
        {
          id: 'field',
          use: 'el/box',
          props: { fill: 'surface' },
          params: { width: 1280, height: 150, radius: 20 },
          place: { x: 50, y: 50 },
          enter: { move: 'scale', amount: 0.06 },
          style: { css: { border: '2px solid var(--m-border)' } },
        },
        {
          id: 'query',
          use: 'type/typed-title',
          at: 'field.end',
          props: { text: 'Find a free hour next week' },
          place: { x: 20, y: 50, anchor: 'left' },
          style: { size: 'title', align: 'left' },
        },
        {
          id: 'cursor',
          use: 'el/box',
          props: { fill: 'accent' },
          params: { width: 16, height: 64, radius: 0 },
          place: { x: 79, y: 50, anchor: 'left' },
          enter: 'fade',
          at: 'query.end',
        },
      ],
      hold: 1.93,
      tracks: {
        scale: [
          [0, 1],
          [3, 1.05, 'sine.inOut'],
        ],
      },
      out: { use: 'transition/blur-dissolve' },
    },
    {
      id: 'breadth',
      intent: 'It works with what people already use.',
      uses: ['scene/marquee-wall', 'fx/marquee-highlight'],
      length: 4,
      layout: { padding: 0, gap: 60 },
      layers: [
        {
          id: 'claim',
          use: 'el/text',
          props: { text: 'Works with the tools you already use' },
          style: { size: 'title' },
          enter: 'rise',
        },
        {
          id: 'wall',
          use: 'scene/marquee-wall',
          at: 0.2,
          props: {
            items: [
              'Mail',
              'Chat',
              'Docs',
              'Tasks',
              'Video calls',
              'Notes',
              'Time off',
              'Rooms',
              'Shifts',
              'Travel',
              'Deadlines',
              'Reviews',
              'Stand-ups',
              'Launches',
              'Holidays',
              'On-call',
              'Workshops',
              'Interviews',
              'Releases',
              'Planning',
            ],
            highlight: 'Rooms',
          },
          style: { size: 'title' },
          enter: { move: 'fade', duration: '$duration.slow' },
        },
      ],
      out: { use: 'transition/blur-dissolve', params: { blur: 24 } },
    },
    {
      id: 'end',
      intent: 'The name, alone, and hold.',
      uses: ['scene/end-card'],
      background: 'inverse',
      layers: [
        {
          id: 'name',
          use: 'type/scramble',
          params: { duration: 0.65 },
          at: 0.3,
          props: { text: 'CALENDAR' },
          style: {
            size: 'headline',
            font: 'display',
            align: 'center',
            css: { 'letter-spacing': '0.12em', 'min-width': '9em' },
          },
        },
      ],
      hold: '$hold_end',
    },
  ],
});
