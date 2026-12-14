// Four looks, each one object. Every route reads the same four. A route decides
// composition and cut; the look decides colour, faces, texture and how things move.
//
// Nothing here is a new schema field. `filmTheme` writes what today's theme can
// carry (roles, accent, scheme); `face` and the builders carry the rest.
import { readFileSync } from 'node:fs';

const file = (name) => new URL('./fonts/' + name, import.meta.url);

export const themes = {
  // The website: near-black navy, a light grotesque, the finest cell.
  page: {
    name: 'Page',
    ui: 'zero',
    scheme: 'dark',
    ground: '#0C0D10',
    raised: '#151924',
    ink: '#F1F4FF',
    quiet: '#98A2BF',
    accent: '#B4C5FF',
    onAccent: '#0C0D10',
    support: '#334AE5',
    onSupport: '#F1F4FF',
    // apps/site/src/lib/grounds.ts `blue`: ground to ice.
    ramp: ['#0C0D10', '#141330', '#1E1E61', '#2730AA', '#334AE5', '#5B77FB', '#A1B5FF', '#E6ECFF'],
    display: { family: 'Aspekta', weight: 450, tracking: -0.05, cap: 0.71, settings: 'normal' },
    mono: { family: 'Paper Mono', file: 'PaperMono.woff2', weight: 400, tracking: -0.01, scale: 1 },
    texture: { pitch: 8, gutter: 1, mark: 'cell', levels: 64 },
    motion: { arrive: 'expressive.out', travel: 'quint.inOut', stagger: 0.08, transition: 'band' },
  },

  // Two inks on newsprint. The old light blue and light red become the plates
  // of one job; where they overprint they make the third, darker ink.
  paper: {
    name: 'Paper',
    ui: 'zero',
    scheme: 'light',
    ground: '#E5E6E0',
    raised: '#F1F2EE',
    ink: '#17161B',
    quiet: '#55565A',
    accent: '#CF2D18',
    onAccent: '#FFFFFF',
    support: '#2440F0',
    onSupport: '#FFFFFF',
    ramp: ['#E5E6E0', '#C9CDE3', '#A9B2EA', '#7F8DED', '#566AEF', '#2440F0', '#1D2A9A', '#17161B'],
    display: { family: 'Spectral', files: { 600: 'Spectral-SemiBold.woff2', 800: 'Spectral-ExtraBold.woff2' }, weight: 800, tracking: -0.04, cap: 0.66, settings: "'lnum' 1" },
    mono: { family: 'Courier Prime', file: 'CourierPrime.woff2', weight: 400, tracking: -0.02, scale: 1.1 },
    texture: { pitch: 12, gutter: 0, mark: 'dot', levels: 5 },
    motion: { arrive: 'snap.out', travel: 'cubic.inOut', stagger: 0.12, transition: 'dot gain' },
  },

  // bydiorama/ui's Hockney: "a minimal white page with one pool blue and the stucco
  // pink of the house as its surface". Every colour is a token that theme resolves to
  // (`tokens` below); the study only decides which one is the ground.
  hockney: {
    name: 'Hockney',
    ui: 'hockney',
    scheme: 'light',
    ground: '#1672C4', // accent
    raised: '#0060AC', // accent, hover
    ink: '#FFFFFF', // bg, and the text on the accent
    quiet: '#FFFFFF',
    accent: '#F5DED7', // muted: the stucco
    onAccent: '#1D1D1F', // text
    support: '#5CB8F0', // accent of the dark scheme
    onSupport: '#101014', // text on that accent
    page: '#FFFFFF', // bg
    stucco: '#FAEBE6', // surface
    // accent, its gradient's end, the dark accent and its hover and active steps, bg
    ramp: ['#1672C4', '#398EE2', '#5CB8F0', '#78CBFF', '#9FD9FF', '#FFFFFF'],
    display: { family: 'Host Grotesk', file: 'HostGrotesk.woff2', weight: 800, tracking: -0.005, cap: 0.7, settings: 'normal' },
    mono: { family: 'Spline Sans Mono', file: 'SplineSansMono.woff2', weight: 600, tracking: -0.02, scale: 0.95 },
    texture: { pitch: 30, gutter: 3, mark: 'tile', levels: 256 },
    motion: { arrive: { spring: { duration: 0.6, bounce: 0.28 } }, travel: 'back.out', stagger: 0.1, transition: 'surge' },
  },

  // The far end: one bit. No hue, no grey, one mono face, no easing. The
  // accent is inversion and the middle tones are only ever a dither.
  bit: {
    name: 'Bit',
    ui: 'zero',
    scheme: 'dark',
    ground: '#000000',
    raised: '#000000',
    ink: '#FFFFFF',
    quiet: '#FFFFFF',
    accent: '#FFFFFF',
    onAccent: '#000000',
    support: '#000000',
    onSupport: '#FFFFFF',
    ramp: ['#000000', '#FFFFFF'],
    display: { family: 'Martian Mono', file: 'MartianMono.woff2', weight: 800, tracking: -0.07, cap: 0.77, settings: "'wdth' 75", stretch: '75%' },
    mono: { family: 'Martian Mono', weight: 500, tracking: -0.02, scale: 0.82 },
    texture: { pitch: 15, gutter: 0, mark: 'bit', levels: 2 },
    motion: { arrive: 'linear', travel: 'linear', stagger: 0.1333, transition: 'scan' },
  },
};

export const order = ['page', 'paper', 'hockney', 'bit'];

/** What today's film `theme` can carry of a look. */
export function filmTheme(look) {
  return {
    ui: look.ui,
    scheme: look.scheme,
    accent: look.accent,
    onAccent: look.onAccent,
    vars: {
      '--m-bg-base': look.ground,
      '--m-bg-sunken': look.ground,
      '--m-bg-surface': look.raised,
      '--m-bg-inverse': look.ink,
      '--m-text-primary': look.ink,
      '--m-text-secondary': look.ink,
      '--m-text-muted': look.quiet,
      '--m-text-inverse': look.ground,
      '--m-border': look.ink,
      '--m-font-display': `"${look.display.family}", sans-serif`,
      '--m-font-mono': `"${look.mono.family}", monospace`,
      '--m-font-body': `"${look.mono.family}", monospace`,
      // Not roles the stage knows. The study layers read them.
      '--s-support': look.support,
      '--s-on-support': look.onSupport,
      '--s-weight': String(look.display.weight),
    },
  };
}

/** @font-face rules for a look. Aspekta comes with theme.ui, so it needs none. */
export function faceCss(look) {
  const seen = new Set(), rule = (family, name, weight) => {
    if (seen.has(name)) return '';
    seen.add(name);
    return `@font-face{font-family:"${family}";font-weight:${weight};font-stretch:75% 112.5%;font-display:block;src:url(data:font/woff2;base64,${readFileSync(file(name)).toString('base64')}) format("woff2")}`;
  };
  // A face is one variable file, or one file per weight.
  return [look.display, look.mono].map((f) => (f.file ? rule(f.family, f.file, '100 900') : Object.entries(f.files ?? {}).map(([w, name]) => rule(f.family, name, w)).join(''))).join('');
}

/** A layer that only brings the faces: the schema has no field for a font file. */
export const face = (look, more = '') => ({
  id: 'face',
  use: 'el/html',
  props: { html: `<style>${faceCss(look)}${more}</style>` },
  place: { x: 0, y: 0, unit: 'px', anchor: 'top-left' },
  style: { css: { width: '1px', height: '1px', 'pointer-events': 'none' } },
});

/** Inline style for a run of display or mono type at `size` px. */
export const displayType = (look, size, { leading = 1, tracking = look.display.tracking, weight = look.display.weight } = {}) =>
  `font-family:var(--m-font-display);font-size:${size}px;font-weight:${weight};letter-spacing:${tracking}em;line-height:${leading};font-feature-settings:${look.display.settings.includes('wdth') ? 'normal' : look.display.settings};${look.display.stretch ? `font-stretch:${look.display.stretch};` : ''}white-space:pre`;
export const monoType = (look, size, { weight = look.mono.weight, leading = 1.2 } = {}) =>
  `font-family:var(--m-font-mono);font-size:${(size * look.mono.scale).toFixed(2)}px;font-weight:${weight};letter-spacing:${look.mono.tracking}em;line-height:${leading};white-space:pre`;
