// Measures every text layer against what is really behind it, on frames of a film.
//   node studies/direction-2/contrast.mjs print-all/craft-page [t,t,…]
// Without times it takes twelve frames, spread over the film.
// Each layer is drawn, hidden and compared: the pixels that change are its glyphs,
// and the ratio is read between the glyph colour and the ground under and beside them.
import { readFileSync } from 'node:fs';
import { browserPath, launch, open } from '../../src/cli/browser.ts';

// A film is mostly watched at half its size or less, so type counts as large from 48 px in
// the frame: 24 px, the WCAG line, once the frame is halved.
const LARGE = 48;
const root = new URL('./', import.meta.url).pathname;

export async function measure(id, times) {
  const film = JSON.parse(readFileSync(`${root}${id}.film.json`, 'utf8'));
  const s = await open(`${root}${id}.film.json`, { size: film.size });
  // The sums run in a browser of their own: a page behind another one hands out stale pictures.
  const other = await launch(browserPath()), probe = await other.newPage();
  const drawn = () => s.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const shot = async () => (await drawn(), await s.page.screenshot({ type: 'png' })).toString('base64');
  const mean = (png) => probe.evaluate(async (d) => {
    const b = await createImageBitmap(await (await fetch(`data:image/png;base64,${d}`)).blob()), c = new OffscreenCanvas(64, 36).getContext('2d');
    c.drawImage(b, 0, 0, 64, 36);
    const p = c.getImageData(0, 0, 64, 36).data; let t = 0;
    for (let i = 0; i < p.length; i += 4) t += 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2];
    return t / (64 * 36 * 255);
  }, png);
  const picked = times ?? Array.from({ length: 12 }, (_, i) => +(((i + 0.5) / 12) * s.duration).toFixed(2));
  const rows = [];
  for (const t of picked) {
    await s.seek(t);
    const full = await shot(), light = await mean(full);
    // One entry per run of text: its own colour, size and box.
    const runs = await s.page.evaluate(() => {
      const out = [];
      for (const layer of document.querySelectorAll('.m-layer')) {
        if (layer.dataset.layer === 'face' || !layer.checkVisibility({ visibilityProperty: true })) continue;
        const own = [...layer.querySelectorAll('*'), layer].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && !e.closest('style,script'));
        const parts = new Map();
        for (const e of own) {
          const c = getComputedStyle(e), key = `${c.color}|${c.fontSize}`;
          (parts.get(key) ?? parts.set(key, { color: c.color, size: parseFloat(c.fontSize), weight: +c.fontWeight, text: '', els: [] }).get(key)).els.push(e);
          parts.get(key).text += e.textContent.trim();
        }
        for (const p of parts.values()) {
          const n = out.length; p.els.forEach((e) => e.setAttribute('data-probe', n));
          const r = p.els.map((e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); });
          const box = [Math.min(...r.map((b) => b.left)), Math.min(...r.map((b) => b.top)), Math.max(...r.map((b) => b.right)), Math.max(...r.map((b) => b.bottom))].map(Math.round);
          out.push({ box, layer: layer.dataset.layer, color: p.color, size: p.size, weight: p.weight, text: p.text.slice(0, 18) });
        }
      }
      return out;
    });
    for (const [n, r] of runs.entries()) {
      await s.page.evaluate((i) => document.querySelectorAll(`[data-probe="${i}"]`).forEach((e) => { e.dataset.was = e.style.cssText; e.style.setProperty('color', 'transparent', 'important'); e.style.setProperty('-webkit-text-fill-color', 'transparent', 'important'); }), n);
      const bare = await shot();
      await s.page.evaluate((i) => document.querySelectorAll(`[data-probe="${i}"]`).forEach((e) => { e.style.cssText = e.dataset.was; }), n);
      const got = await probe.evaluate(async ([a, b, box]) => {
        const read = async (d) => { const m = await createImageBitmap(await (await fetch(`data:image/png;base64,${d}`)).blob()), c = new OffscreenCanvas(m.width, m.height).getContext('2d'); c.drawImage(m, 0, 0); return c.getImageData(0, 0, m.width, m.height); };
        const p = await read(a), q = await read(b), W = p.width, H = p.height, lin = (v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        const lum = (d, i) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
        const mark = new Uint8Array(W * H); let count = 0;
        for (let i = 0; i < mark.length; i++) { const j = i * 4, x = i % W, y = (i / W) | 0; if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) continue; if (Math.abs(p.data[j] - q.data[j]) + Math.abs(p.data[j + 1] - q.data[j + 1]) + Math.abs(p.data[j + 2] - q.data[j + 2]) > 24) { mark[i] = 1; count++; } }
        if (count < 40) return null;
        // Glyph colour: the middle of the changed pixels. Ground: those within 6 px outside them.
        const ink = [], ground = [];
        for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
          const i = y * W + x;
          if (mark[i]) { if (mark[i - 1] && mark[i + 1] && mark[i - W] && mark[i + W]) ink.push(lum(p.data, i * 4)); continue; }
          let near = false;
          for (let k = 1; k <= 6 && !near; k++) near = (x >= k && mark[i - k]) || (x + k < W && mark[i + k]) || mark[i - k * W] || mark[i + k * W];
          if (near) ground.push(lum(p.data, i * 4));
        }
        if (!ink.length || !ground.length) return null;
        ink.sort((m, n) => m - n); ground.sort((m, n) => m - n);
        const at = (l, k) => l[Math.min(l.length - 1, Math.floor(k * l.length))], t = at(ink, 0.5), ratio = (g) => (Math.max(t, g) + 0.05) / (Math.min(t, g) + 0.05);
        const all = ground.map(ratio).sort((m, n) => m - n), avg = ground.reduce((m, n) => m + n, 0) / ground.length;
        return { mean: ratio(avg), p10: at(all, 0.1), worst: at(all, 0.02) };
      }, [full, bare, r.box]);
      if (got) rows.push({ id, t, light: +light.toFixed(3), layer: r.layer, text: r.text, size: Math.round(r.size), need: r.size >= LARGE ? 3 : 4.5, ...Object.fromEntries(Object.entries(got).map(([k, v]) => [k, +v.toFixed(2)])) });
    }
    await s.page.evaluate(() => document.querySelectorAll('[data-probe]').forEach((e) => e.removeAttribute('data-probe')));
  }
  await other.close();
  await s.close();
  return rows;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [id, at] = process.argv.slice(2);
  for (const r of await measure(id, at?.split(',').map(Number))) console.log([r.id, r.t, r.layer, JSON.stringify(r.text), r.size + 'px', `mean ${r.mean}`, `p10 ${r.p10}`, `worst ${r.worst}`, `needs ${r.need}`, r.p10 < r.need ? (r.mean < r.need ? 'FAIL' : 'uneven') : 'ok'].join('  '));
}
