// Cut the homepage's starter clips from their full renders, with ffmpeg. First, from the repository root:
//   node studies/direction-2/print-all/build.mjs make render post-page craft-hockney feature-page bento-paper showcase-bit
//   node apps/site/scripts/cut-clips.mjs
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { starterClips } from '../src/lib/content.ts';

const root = resolve(import.meta.dirname, '../../..');
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args]);

for (const { source, parts, clip, still } of starterClips) {
  const from = join(root, 'studies/direction-2/print-all/renders', source + '.mp4');
  const to = join(root, 'apps/site/public/media/filmstrip', clip);
  // A film that loops can start in its middle, so that it ends on a frame worth resting on.
  const cuts = parts.map(([a, b], i) => `[0]trim=${a}:${b},setpts=PTS-STARTPTS[p${i}]`).join(';');
  const joined = parts.map((_, i) => `[p${i}]`).join('') + `concat=n=${parts.length}[v]`;
  ffmpeg('-i', from, '-filter_complex', `${cuts};${joined}`, '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '23',
    '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', to);
  // The still is the clip's own last frame, taken through RGB so that the two have the same colours.
  ffmpeg('-sseof', '-0.2', '-i', to, '-vf', 'scale=in_color_matrix=bt709:in_range=tv,format=gbrp,scale=out_color_matrix=bt601:out_range=pc,format=yuvj444p', '-update', '1', '-q:v', '3', to.replace(clip, still));
  console.log(clip, Math.round(statSync(to).size / 1024) + ' KB,', still, Math.round(statSync(to.replace(clip, still)).size / 1024) + ' KB');
}
