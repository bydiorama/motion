// Reads set type as light: draws it in the renderer's own browser and returns,
// for every sample, the distance to the nearest glyph edge and where that edge is.
import { launch } from '../../../src/cli/browser.ts';
import { faceCss } from '../themes.mjs';
import { ASPEKTA_URL } from '../../../src/dom/ui-themes.css.ts';

const base = `@font-face{font-family:"Aspekta";font-weight:100 900;src:url("${ASPEKTA_URL}") format("woff2")}`;

/** Opens the browser once with a look's faces. `close` it when the pictures are made. */
export async function press(look) {
  const browser = await launch();
  const page = await browser.newPage();
  const load = async (runs) => {
    await page.setContent(
      `<!doctype html><style>${base}${faceCss(look)}*{margin:0}body{background:#fff;color:#000;--m-font-display:"${look.display.family}";--m-font-mono:"${look.mono.family}"}body>div{position:absolute;width:max-content;font-kerning:normal;text-rendering:geometricPrecision;-webkit-font-smoothing:antialiased}</style>` +
        runs.map((r) => `<div style="left:${r.x ?? 0}px;top:${r.y ?? 0}px">${r.html}</div>`).join(''),
    );
    await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load()).concat(document.fonts.ready)));
  };
  return {
    /** Widths of set lines, in px. */
    async measure(html) {
      await load(html.map((h) => ({ html: h })));
      return page.evaluate(() => [...document.querySelectorAll('body>div')].map((d) => d.getBoundingClientRect().width));
    },
    /** Each run's mean ink per sample, `unit` px square, and the box of its ink in stage px. */
    async rasterise({ width, height, unit, runs }) {
      await page.setViewportSize({ width, height });
      await load(runs);
      const columns = Math.ceil(width / unit), rows = Math.ceil(height / unit);
      const out = [];
      for (let i = 0; i < runs.length; i++) {
        await page.evaluate((n) => document.querySelectorAll('body>div').forEach((d, j) => (d.style.visibility = j === n ? 'visible' : 'hidden')), i);
        const shot = await page.screenshot();
        const { sum, ink } = await page.evaluate(
          async ([src, u, w, h]) => {
            const img = new Image();
            img.src = src;
            await img.decode();
            const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d', { willReadFrequently: true });
            g.drawImage(img, 0, 0);
            const d = g.getImageData(0, 0, c.width, c.height).data;
            const sum = new Float32Array(w * h), ink = [1e9, 1e9, -1, -1];
            for (let y = 0; y < c.height; y++)
              for (let x = 0; x < c.width; x++) {
                const v = 255 - d[(y * c.width + x) * 4];
                if (!v) continue;
                sum[((y / u) | 0) * w + ((x / u) | 0)] += v;
                if (v > 127) { ink[0] = Math.min(ink[0], x); ink[1] = Math.min(ink[1], y); ink[2] = Math.max(ink[2], x + 1); ink[3] = Math.max(ink[3], y + 1); }
              }
            return { sum: Array.from(sum, (v) => Math.round(v / (u * u))), ink };
          },
          ['data:image/png;base64,' + shot.toString('base64'), unit, columns, rows],
        );
        out.push({ ink, cover: Float32Array.from(sum, (v) => v / 255) });
      }
      return { columns, rows, unit, runs: out };
    },
    close: () => browser.close(),
  };
}

/** Distance in px from every sample to the nearest ink, with that ink's column and row. */
export function distances({ columns, rows, unit }, cover, ink = 0.5) {
  const nx = new Int16Array(columns * rows).fill(-1);
  const ny = new Int16Array(columns * rows).fill(-1);
  const best = new Float32Array(columns * rows).fill(1e9);
  for (let i = 0; i < cover.length; i++)
    if (cover[i] >= ink) {
      nx[i] = i % columns;
      ny[i] = (i / columns) | 0;
      best[i] = 0;
    }
  const pull = (x, y, dx, dy) => {
    const a = x + dx, b = y + dy;
    if (a < 0 || b < 0 || a >= columns || b >= rows) return;
    const j = b * columns + a, i = y * columns + x;
    if (nx[j] < 0) return;
    const d = Math.hypot(nx[j] - x, ny[j] - y);
    if (d < best[i]) {
      best[i] = d;
      nx[i] = nx[j];
      ny[i] = ny[j];
    }
  };
  // Two sweeps each way carry the nearest ink across the whole frame.
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) for (const [a, b] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) pull(x, y, a, b);
      for (let x = columns - 1; x >= 0; x--) pull(x, y, 1, 0);
    }
    for (let y = rows - 1; y >= 0; y--) {
      for (let x = columns - 1; x >= 0; x--) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) pull(x, y, a, b);
      for (let x = 0; x < columns; x++) pull(x, y, -1, 0);
    }
  }
  for (let i = 0; i < best.length; i++) best[i] *= unit;
  return { distance: best, nx, ny };
}
