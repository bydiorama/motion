import { arrived, MIX, REACH, threshold, TILE, tileLevel } from './band';
import { bandRoles, colours } from './colours';

/**
 * Draws the hand-over's leading edge: a strip of the band that rides along the slant wipe. It is
 * drawn once per size and only ever moved by a transform.
 *
 * `slope` is the wipe's own: how far its edge leans left, in px, for each px down.
 */
export function drawEdge(canvas: HTMLCanvasElement, { width, height, slope }: { width: number; height: number; slope: number }) {
  const context = canvas.getContext('2d');
  if (!context) return;
  // On the opening's 10px grid; a phone's narrower frame takes a finer one, so the band stays a band.
  const cell = Math.min(10, Math.max(5, Math.round(width / 130)));
  const tile = Math.round(cell * TILE);
  const inset = Math.floor((cell - tile) / 2);
  const rows = Math.ceil(height / cell);
  const lean = (slope * height) / 2 / cell;
  // The wipe's hard edge hides behind the first column where the new frame is whole.
  const before = Math.ceil(lean + MIX + REACH);
  const columns = before + Math.ceil(lean + REACH - MIX);
  const scale = Math.min(2, devicePixelRatio || 1);
  canvas.width = columns * cell * scale;
  canvas.height = rows * cell * scale;
  canvas.style.width = columns * cell + 'px';
  canvas.style.height = rows * cell + 'px';
  canvas.style.left = -before * cell + 'px';

  const [ground, ...inks] = colours(canvas, ['--ui-bg-base', ...bandRoles]);
  context.scale(scale, scale);
  for (let row = 0; row < rows; row++) {
    const middle = before - MIX + lean - slope * (row + 0.5);
    for (let column = 0; column < columns; column++) {
      const distance = column + 0.5 - middle;
      const at = threshold(column, row);
      const level = tileLevel(distance, at);
      // Past the mix the wipe itself covers the frame; one cell more hides the seam.
      if (distance < MIX + 1 && arrived(distance, at)) {
        context.fillStyle = ground;
        context.fillRect(column * cell, row * cell, cell, cell);
      }
      if (level) {
        context.fillStyle = inks[level - 1];
        context.fillRect(column * cell + inset, row * cell + inset, tile, tile);
      }
    }
  }
  return { reach: (MIX + REACH) * cell };
}
