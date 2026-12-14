// Run from the repository with the local Motion CLI and ffmpeg installed.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { brandFrame, starterFilms, themes } from '../src/lib/content.ts';

const root = resolve(import.meta.dirname, '../../..');
const media = join(root, 'apps/site/public/media/filmstrip');
const scratch = mkdtempSync(join(tmpdir(), 'motion-posters-'));
const read = slug => JSON.parse(readFileSync(join(root, 'films', slug + '.film.json'), 'utf8'));
const cli = (...args) => execFileSync(process.execPath, [join(root, 'bin/motion.mjs'), ...args], { encoding: 'utf8' });

function still(name, film, scale) {
  const path = join(scratch, name + '.film.json');
  writeFileSync(path, JSON.stringify(film));
  cli('stills', path, '--at', String(film.poster), '--scale', String(scale));
  const folder = join(scratch, 'out', name, 'stills');
  return join(folder, readdirSync(folder).find(file => file.endsWith('.png')));
}

try {
  const reel = read('craft-reel');
  const { scenes } = JSON.parse(cli('inspect', join(root, 'films/craft-reel.film.json'), '--json'));
  const { start } = scenes.find(s => s.id === 'blocks');
  if (Math.abs(start + brandFrame - reel.poster) > .001) throw Error('Update brandFrame to match the Craft poster.');
  const scene = reel.scenes.find(s => s.id === 'blocks');
  for (const { file, setting, more } of themes) {
    const theme = more ? reel.theme : Object.fromEntries(setting);
    const shot = { ...reel, theme, poster: brandFrame, scenes: [scene] };
    copyFileSync(still(file.slice(0, -4), shot, 1), join(media, file));
  }
  for (const [slug, , , name] of starterFilms) {
    const png = still(slug, read(slug), .5);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', png, '-vf',
      'scale=288:225:force_original_aspect_ratio=decrease:flags=lanczos,setsar=1', join(media, 'starter-' + name + '.png')]);
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
