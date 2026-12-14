// Film-space counterparts of apps/site/src/lib/band.ts and grounds.ts.
// Only the builder runs these. Every saved frame is a function of Motion tracks.
import { layer } from '@bydiorama/motion/build';

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const threshold = (x, y) => (bayer[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
export const clamp = (n) => Math.min(1, Math.max(0, n));
export const glow = (d) => Math.exp(-d * d);

export function scatter(col, row, light, grain = 1) {
  const at = threshold(col, row);
  const grainAt = threshold(col + (row >> 2), row + (col >> 2));
  const coverage = clamp(4 * (light / 2.4 - at) + 0.5) * clamp(light * 5);
  const level = Math.max(light, 1.65) + grain * (0.5 - grainAt) * 1.32;
  return (0.26 * light + coverage * (level - 0.26 * light)) / 7;
}

// Group cells by arrival time and intensity. One path per light level,
// one opacity track per phase. No per-cell DOM nodes or animated textures.
export function matrix(id, { x, y, width, height, pitch, size, color, cell, keys }) {
  const groups = new Map();
  for (let j = 0; j + size <= height; j += pitch) {
    for (let i = 0; i + size <= width; i += pitch) {
      const sample = cell(i + size / 2, j + size / 2, i / pitch, j / pitch);
      if (!sample) continue;
      const [phase, light] = sample;
      const level = Math.round(clamp(light) * 10);
      if (!level) continue;
      if (!groups.has(phase)) groups.set(phase, new Map());
      const paths = groups.get(phase);
      paths.set(level, (paths.get(level) || '') + `M${i} ${j}h${size}v${size}h-${size}Z`);
    }
  }
  return [...groups].map(([phase, paths]) => {
    const body = [...paths].map(([level, d]) => `<path opacity="${level / 10}" d="${d}"/>`).join('');
    return layer(`${id}-${phase}`, 'el/html', {
      props: { html: `<svg width="${width}" height="${height}" style="display:block;fill:${color}">${body}</svg>` },
      place: { x, y, anchor: 'top-left', unit: 'px' },
      tracks: { opacity: keys(phase).map(([time, value, ease = 'sine.inOut']) => [+time.toFixed(4), value, ease]) },
    });
  });
}
