/** Craft and Install: the prompts become rules, then the title rises and the arc draws. */
import { progress, resolveEase } from '../../../../src/core/ease.ts';
import { pathDraw } from '../../../../src/primitives/fx/path-draw.ts';
import { fillLevel, fillShares, fillText } from '../../../../src/primitives/type/fill-text.ts';
import { maskReveal } from '../../../../src/primitives/type/mask-reveal.ts';
import { media } from './content';
import { reduced } from './motion';
import type { StageSequence } from './player';
import { clamp, readingProgress } from './position';
import { all, context, defaults, DIM, drawn, even, glide, mix, snap, trace, wake } from './stagecraft';
import { createTiles, TOP_LEVEL } from './tiles';

/* Craft: an arrow crosses from each prompt, and the rule fills word by word where it lands. */
const CROSS = 0.35;

function rule(row: HTMLElement): { length: number; seek(time: number): void } {
  const arrow = row.querySelector<HTMLElement>('[data-craft-arrow]')!;
  const text = row.querySelector<HTMLElement>('[data-craft-words]')!;
  const source = row.querySelector<HTMLElement>('[data-craft-source]')!;
  const crossing = arrow.cloneNode(true) as HTMLElement;
  crossing.classList.add('craft-rules__arrow--crossing');
  crossing.hidden = true;
  row.append(crossing);
  const words = text.textContent!.split(' ').map(word => Object.assign(document.createElement('span'), { textContent: word }));
  text.replaceChildren(...words.flatMap((word, i) => i ? [' ', word] : [word]));

  const { duration, dim, soft, ease } = defaults(fillText.params) as { duration: number; dim: number; soft: number; ease: string };
  const pace = resolveEase(ease);
  let way: [x: number, y: number, dx: number, dy: number, scale: number] | null = null;
  new ResizeObserver(() => { way = null; }).observe(row);
  /** Beside each other, the arrow becomes the dot by the rule's source. Stacked, it steps down into the rule. */
  const lay = (): NonNullable<typeof way> => {
    const box = row.getBoundingClientRect();
    const from = arrow.getBoundingClientRect();
    const to = source.getBoundingClientRect();
    const at = [from.left - box.left, from.top - box.top] as const;
    return from.right < to.left
      ? [...at, to.left + 3 - from.left - from.width / 2, to.top + to.height / 2 - from.top - from.height / 2, 6 / from.width]
      : [...at, 0, from.height * 0.8, 0.7];
  };
  return {
    length: CROSS + duration,
    seek(time) {
      const crossed = progress(time, 0, CROSS, glide);
      crossing.hidden = crossed <= 0 || crossed >= 1;
      if (!crossing.hidden) {
        const [x, y, dx, dy, scale] = way ??= lay();
        crossing.style.transform = `translate(${(x + dx * crossed).toFixed(1)}px, ${(y + dy * crossed).toFixed(1)}px) scale(${mix(1, scale, crossed).toFixed(3)})`;
        crossing.style.opacity = (1 - progress(time, CROSS * 0.7, CROSS * 0.3, even)).toFixed(3);
      }
      wake(arrow.firstElementChild as HTMLElement, progress(time, 0, 0.2, snap));
      wake(source, progress(time, CROSS * 0.8, 0.25, snap));
      const shares = fillShares(words.length, pace(clamp((time - CROSS) / duration)), soft);
      words.forEach((word, i) => {
        const level = fillLevel(shares[i], dim);
        word.style.opacity = level >= 1 ? '' : level.toFixed(3);
      });
    },
  };
}

export function craft(): StageSequence[] {
  const list = document.querySelector<HTMLElement>('[data-craft-rules] ol');
  if (!list) return [];
  const rows = all(list, '[data-craft-rule]');
  const rules = rows.map(rule);
  /** Each row starts as the last words of the one before are filling. */
  const STEP = 1.4;
  return [
    {
      stage: list, when: matchMedia('(min-width: 801px)'), name: fillText.slug, length: STEP * (rules.length - 1) + rules[0].length,
      seek: time => rules.forEach(({ seek }, i) => seek(Math.max(0, time - STEP * i))),
    },
    ...rules.map(({ length, seek }, i) => ({ stage: rows[i], scope: rows[i], when: matchMedia('(max-width: 800px)'), name: fillText.slug, length, seek })),
  ];
}

/** The copper ground moves with the scroll alone, and is in place once its statement is all in view. */
export function drift() {
  const statement = document.querySelector<HTMLElement>('[data-craft-statement]');
  if (!statement) return;
  const DRIFT = 48;
  let from = 0;
  let to = 0;
  let frame = 0;
  let shown = 0;
  const move = () => {
    frame = 0;
    const left = reduced.matches ? 0 : Math.round(DRIFT * (1 - readingProgress(scrollY, from, to)) * 2) / 2;
    if (left === shown) return;
    shown = left;
    statement.style.setProperty('--drift', String(left));
  };
  const measure = () => {
    const { top, height } = statement.getBoundingClientRect();
    from = top + scrollY - innerHeight;
    to = from + height + (document.querySelector<HTMLElement>('[data-dock]')?.offsetHeight ?? 0);
    move();
  };
  addEventListener('scroll', () => { frame ||= requestAnimationFrame(move); }, { passive: true });
  addEventListener('resize', measure, { passive: true });
  new ResizeObserver(measure).observe(document.querySelector('main')!);
  reduced.addEventListener('change', move);
  measure();
}

/* Install: the title's words rise into view, and further down the arc draws from left to right. */
function title(heading: HTMLElement): StageSequence {
  const words = document.createElement('span');
  words.textContent = heading.textContent;
  const rising = document.createElement('span');
  rising.className = 'install-title__rising';
  rising.setAttribute('aria-hidden', 'true');
  rising.hidden = true;
  heading.replaceChildren(words, rising);
  const text = { text: words.textContent! };
  const params = { ...defaults(maskReveal.params), unit: 'word' };
  const LENGTH = maskReveal.duration(text, params, context);
  let move: ReturnType<typeof maskReveal.build> | null = null;
  new ResizeObserver(() => { move = null; }).observe(heading);
  return {
    stage: heading, length: LENGTH, name: maskReveal.slug,
    seek(time) {
      rising.hidden = time >= LENGTH;
      // The heading keeps its place and its text for a screen reader, and shows nothing of its own meanwhile.
      words.style.opacity = rising.hidden ? '' : '0';
      if (rising.hidden) return;
      if (!move) {
        rising.style.cssText = '';
        move = maskReveal.build(rising, text, params, context);
      }
      move.seek(time);
    },
  };
}

function arc(stage: HTMLElement): StageSequence {
  /** The rows above the arc hold only faint dots, so they are left to the still. */
  const tiles = createTiles(stage.parentElement!, media('install.png'), undefined, 44);
  const { ease } = defaults(pathDraw.params) as { ease: string };
  const DRAW = 1.8;
  const LENGTH = DRAW + 0.4;
  const pen = resolveEase(ease);
  let curve: number[] = [];
  /** The arc's first and last columns. */
  let ends: [number, number] = [0, 0];
  /** Where the head runs from and to. */
  let path: [number, number] = [0, 0];
  let last: number | null = null;
  return {
    stage, name: pathDraw.slug, length: LENGTH, ...drawn(tiles),
    seek(time) {
      if (time >= LENGTH) {
        last = null;
        return tiles.hide();
      }
      if (!tiles.still) return;
      if (!curve.length) {
        const { columns, levels } = tiles.still;
        curve = trace(tiles.still);
        const bright = curve.map((_, column) => levels.some((level, i) => i % columns === column && level >= 5));
        ends = [bright.indexOf(true), bright.lastIndexOf(true)];
      }
      // A narrow page cuts both ends off, so the head starts and stops at the page's own edges.
      if (last === null) {
        tiles.canvas.hidden = false;
        const cut = Math.max(0, curve.length * (1 - stage.clientWidth / tiles.canvas.clientWidth) / 2);
        path = [Math.max(ends[0], cut) - 4, Math.min(ends[1], curve.length - cut) + 4];
      }
      const head = mix(...path, progress(time, 0, DRAW, pen));
      tiles.canvas.style.opacity = (1 - progress(time, DRAW, LENGTH - DRAW, even)).toFixed(3);
      if (head === last) return;
      // Only the columns the head has crossed since the last frame change.
      const near = last === null ? undefined : [Math.min(last, head) - 4, Math.max(last, head) + 5] as const;
      last = head;
      tiles.draw((column, row, level) => {
        const behind = head - column;
        const tip = Math.hypot(behind, row - curve[column]);
        const lit = column >= ends[0] && column <= ends[1] && tip < 3 ? TOP_LEVEL + 0.5 - tip * 1.5 : 0;
        return Math.max(level * mix(DIM, 1, clamp(behind / 3 + 0.5)), lit);
      }, 0.5, near);
    },
  };
}

export function install(): StageSequence[] {
  const heading = document.querySelector<HTMLElement>('[data-install-title]');
  const ground = document.querySelector<HTMLElement>('[data-install-arc]');
  return heading && ground ? [title(heading), arc(ground)] : [];
}
