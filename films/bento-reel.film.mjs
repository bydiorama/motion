// Ferro. A continuous light field. Every column samples a periodic
// function on Motion's timeline. There is no frame sequence or clock.
import { film, layer, scene } from '@bydiorama/motion/build';
import { matrix, threshold } from './light.mjs';

const fps = 30,
  period = 8.1;
const tau = 2 * Math.PI;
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
  line: 'var(--m-border)',
};
const blue = 'oklch(from var(--m-accent) .5 calc(c * 2.2) h)';
const deep = 'oklch(from var(--m-accent) .29 calc(c * 1.18) h)';
const ice = 'color-mix(in srgb,var(--m-accent) 30%,white)';
const paint = (id, x, y, w, h, fill, tracks) =>
  layer(id, 'el/box', {
    place: { x, y, unit: 'px', anchor: 'center' },
    params: { width: w, height: h, radius: 0 },
    props: { fill },
    tracks,
  });

// Two trains of crests. UI sweep's 1.15 and 2.3 harmonics bend each
// sheet. Ease them apart, increase interference, then phase-lock at 2π.
const sheets = [
  `linear-gradient(transparent, ${deep} 22%, ${blue} 38%, ${R.accent} 46%, ${ice} 49%, ${blue} 51%, transparent 58%, ${blue} 62%, transparent 71%, ${deep} 81%, transparent)`,
  `linear-gradient(transparent 6%, ${blue} 24%, transparent 27%, ${deep} 35%, ${R.accent} 48%, ${ice} 50%, transparent 53%, ${blue} 57%, transparent 72%, ${deep} 84%, transparent)`,
];

function displacement(u, t, side) {
  const q = 4.65 * u - 2.3;
  const split = 0.5 - 0.5 * Math.cos(t);
  const fold = 0.55 * Math.sin(1.15 * q + t) + 0.18 * Math.sin(2.3 * q - t);
  const band = 0.54 * side + 0.2 * Math.sin(q + t);
  const wave = 0.59 * Math.sin(2 * q + t * 2 + side * 1.6) + 0.12 * Math.cos(3 * q - t);
  const interference = (0.5 - 0.5 * Math.cos(t)) * (0.5 - 0.5 * Math.sin(t));
  return fold * (1 - split) + band * (split - interference) + wave * interference;
}

function field(id, x, y, cols, rows, pitch, detail = false) {
  const width = cols * pitch,
    height = rows * pitch;
  const lights = [];
  for (let c = 0; c < cols; c++) {
    const u = (c + 0.5) / cols;
    for (const side of detail ? [1] : [-1, 1]) {
      const keys = Array.from({ length: 28 }, (_, frame) => {
        const t = (tau * (frame % 27)) / 27 + (detail ? 2.1 : 0);
        const y = displacement(u, t, side);
        return [+((frame * period) / 27).toFixed(2), +(y * height * 0.34).toFixed(2), 'linear'];
      });
      lights.push(
        paint(
          id + '-' + (side === 1 ? 'front' : 'back') + '-' + c,
          x + (c + 0.5) * pitch,
          y + height / 2,
          pitch,
          Math.round(height * 0.47),
          sheets[side === 1 ? 0 : 1],
          { y: keys },
        ),
      );
    }
  }
  // The gaps and dither stay on the same screen while the crests move.
  // One repeating 4 × 4 Bayer cell. No image or moving noise source.
  const screen = Array.from({ length: 16 }, (_, i) => {
    const a = i % 4,
      b = Math.floor(i / 4),
      alpha = (threshold(a, b) ** 2 * 0.56).toFixed(3);
    const slit = (k, angle) =>
      `repeating-linear-gradient(${angle}deg,transparent 0 ${k * pitch}px,black ${k * pitch}px ${(k + 1) * pitch}px,transparent ${(k + 1) * pitch}px ${pitch * 4}px)`;
    return `<i style="position:absolute;inset:0;background:${R.well};opacity:${alpha};mask-image:${slit(a, 90)},${slit(b, 180)};mask-composite:intersect"></i>`;
  }).join('');
  const lattice = `repeating-linear-gradient(90deg, transparent 0 ${pitch - 2}px, ${R.well} ${pitch - 2}px ${pitch}px),repeating-linear-gradient(180deg,transparent 0 ${pitch - 2}px,${R.well} ${pitch - 2}px ${pitch}px),linear-gradient(90deg,${R.well},transparent 13% 87%,${R.well})`;
  lights.push(
    layer(id + '-screen', 'el/html', {
      place: { x, y, unit: 'px', anchor: 'top-left' },
      props: { html: `<div style="width:${width}px;height:${height}px;background:${lattice}">${screen}</div>` },
    }),
  );
  return lights;
}

// UI status-matrix's sine signal, quantised to five rows. Hold a dim
// screen within each toast and relight the beam after each stack change.
const screen = `<svg width="52" height="52" style="flex:none;fill:${R.accent};opacity:.22">${Array.from({ length: 25 }, (_, i) => `<rect x="${2 + (i % 5) * 10}" y="${2 + Math.floor(i / 5) * 10}" width="8" height="8"/>`).join('')}</svg>`;
const status = matrix('status', {
  x: 1485,
  y: 680,
  width: 48,
  height: 48,
  pitch: 10,
  size: 8,
  color: R.accent,
  cell: (_, __, col, row) => [col * 5 + row, 1],
  keys(cell) {
    const col = Math.floor(cell / 5),
      row = cell % 5;
    const beam = (t) => Math.round(2 - 2 * Math.sin((Math.PI * (col - t)) / 5)) === row;
    const keys = Array.from({ length: 61 }, (_, tick) => {
      const t = (tick * 8.1) / 60,
        age = (t + 1.39) % 2.7;
      const value = beam(tick) ? 1 : beam(tick - 1) ? 0.56 : beam(tick - 2) ? 0.24 : 0;
      return [t, age < 0.68 || age > 2.56 ? 0 : value];
    });
    return keys.filter(([, v], i) => v !== keys[i - 1]?.[1] || v !== keys[i + 1]?.[1]);
  },
});

const type = (size, color = 'inherit') =>
  `font:300 ${size}px/1 var(--m-font-display);letter-spacing:-0.035em;color:${color}`;
const label = (s, color = R.muted) => `<span style="font:500 28px/1.3 var(--m-font-body);color:${color}">${s}</span>`;
/** A tile of text: a label above, a figure or a word below. */
const panel = (ground, fg, top, bottom, size) =>
  `<div style="width:100%;height:100%;box-sizing:border-box;padding:32px 36px;background:${ground};color:${fg};display:flex;flex-direction:column;justify-content:space-between">${top}<span style="${type(size, fg)}">${bottom}</span></div>`;
/** A notification card in ui's own manner: a hairline, no shadow. */
const toast = (who, text) =>
  `<div style="width:100%;height:100%;display:grid;place-items:center;background:${R.well}"><div style="width:86%;box-sizing:border-box;padding:24px 26px;border-radius:var(--ui-radius-lg);background:${R.page};box-shadow:inset 0 0 0 1px ${R.line};display:flex;gap:18px;align-items:center">${screen}<div style="display:flex;flex-direction:column;gap:4px">${label(who)}<span style="font:500 30px/1.25 var(--m-font-body);color:${R.text}">${text}</span></div></div></div>`;

export default film({
  title: 'Bento reel',
  size: [1920, 1080],
  fps,
  loop: true,
  poster: 0,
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
      'bento',
      [
        layer('grid', 'scene/bento-grid', {
          props: {
            areas: 'a b b c / d b b e / d f g e',
            counts: [1, 1, 1, 3, 3, 3, 3],
            items: [
              panel(R.accent, R.onAccent, label('Motion study', R.onAccent), 'ferro', 124),
              `<div style="width:100%;height:100%;background:${R.well}"></div>`,
              `<div style="width:100%;height:100%;background:${R.card};display:grid;align-content:end;padding-bottom:24px;box-sizing:border-box;gap:8px">${label('Detail')}<span style="${type(44, R.text)}">Phase shift</span></div>`,
              panel(R.card, R.text, label('Frames per second'), fps, 160),
              panel(R.ink, R.onInk, label('Frames per loop', R.onInk), Math.round(period * fps), 160),
              panel(R.subtle, R.text, label('Seconds'), period, 160),
              toast('Playback', 'Looping'),
              toast('Signal', 'Two layers'),
              toast('Phase', 'Continuous'),
              panel(R.well, R.text, label('Motion'), 'Fold', 46),
              panel(R.well, R.text, label('Motion'), 'Bands', 46),
              panel(R.well, R.text, label('Motion'), 'Interference', 46),
              panel(R.accent, R.onAccent, label('Palette', R.onAccent), 'Accent', 40),
              panel(R.ink, R.onInk, label('Palette', R.onInk), 'Inverse', 40),
              panel(R.card, R.text, label('Palette'), 'Surface', 40),
            ],
            swaps: ['fade', 'fade', 'fade', 'fade', 'stack', 'slide-up', 'slide-up'],
          },
          params: { width: 94, gap: 20, hold: 2.15, swap_time: 0.55, offset: 0.42, stagger: 0 },
        }),
        ...field('ferro', 516, 64, 74, 52, 12),
        ...field('detail', 1452, 76, 48, 20, 8, true),
        ...status,
      ],
      {
        intent: 'Two waves fold, separate and meet again on a fixed grid.',
        background: 'base',
        layout: { padding: 0, justify: 'center' },
        hold: 0,
      },
    ),
  ],
});
