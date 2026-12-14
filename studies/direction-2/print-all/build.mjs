// Rebuild the five films in the four themes:
//   node studies/direction-2/print-all/build.mjs [make|check|pace|render]… [film[-theme]…]
// With no film named it takes all 20. One film source per film; THEME picks the look.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const films = ['craft', 'feature', 'showcase', 'post', 'bento'], looks = ['page', 'paper', 'hockney', 'bit'];
const root = fileURLToPath(new URL('../../../', import.meta.url)), here = 'studies/direction-2/print-all/';
const known = ['make', 'check', 'pace', 'render'], args = process.argv.slice(2), named = args.filter((a) => !known.includes(a));
const all = films.flatMap((f) => looks.map((l) => [f, l])).filter(([f, l]) => !named.length || named.includes(f) || named.includes(`${f}-${l}`));
const steps = args.filter((a) => known.includes(a));

/** One command; resolves with what it printed. */
const run = (cli, env) => new Promise((done) => {
  const p = spawn('node', ['bin/motion.mjs', ...cli], { cwd: root, env: { ...process.env, ...env } });
  let text = '';
  p.stdout.on('data', (d) => (text += d)); p.stderr.on('data', (d) => (text += d));
  p.on('close', (code) => done([code, text.trim()]));
});

mkdirSync(root + here + 'renders', { recursive: true });
// Craft in Bit plays two shots of an earlier study, which is made first where it is missing.
const typed = 'studies/direction-2/light/craft-bit.film', wants = all.some(([f, l]) => f === 'craft' && l === 'bit');
if (wants && !existsSync(root + typed + '.json')) console.log((await run(['make', typed + '.mjs', '--out', typed + '.json'])).join(' '));
for (const step of steps.length ? steps : ['make', 'check', 'pace', 'render']) {
  const queue = [...all];
  // Long renders share the machine; the rest is light.
  await Promise.all(Array.from({ length: step === 'render' ? 4 : 6 }, async () => {
    for (let job; (job = queue.shift());) {
      const id = job.join('-'), json = `${here}${id}.film.json`;
      const cli = { make: ['make', `${here}${job[0]}.film.mjs`, '--out', json], check: ['check', json], pace: ['pace', json], render: ['render', json, '--out', `${here}renders/${id}.mp4`, '--crf', '16'] }[step];
      const [code, text] = await run(cli, { THEME: job[1] });
      console.log(`\n== ${step} ${id} (exit ${code})\n${text}`);
    }
  }));
}
