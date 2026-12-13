/** Craft and Install: the prompts become rules, then the title rises and the arc draws. */
import { progress, resolveEase } from '../../../../src/core/ease.ts';
import { pathDraw } from '../../../../src/primitives/fx/path-draw.ts';
import { fillLevel, fillShares, fillText } from '../../../../src/primitives/type/fill-text.ts';
import { maskReveal } from '../../../../src/primitives/type/mask-reveal.ts';
import { reduced } from './motion';
import type { StageSequence } from './player';
import { clamp } from './position';
import { all, context, defaults, even, glide, mix, snap, wake } from './stagecraft';
import { ridge, surface } from './tiles';

/* Craft: an arrow crosses from each prompt, and the rule fills word by word where it lands. */
const CROSS = .42;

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
    length: CROSS + duration + .26,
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
  const statement = document.querySelector<HTMLElement>('[data-craft-statement]')!;
  const STEP = rules[0].length;
  return [
    {
      stage: list, when: matchMedia('(min-width: 801px)'), name: fillText.slug, length: STEP * (rules.length - 1) + rules[0].length,
      seek: time => rules.forEach(({ seek }, i) => seek(Math.max(0, time - STEP * i))),
    },
    ...rules.map(({ length, seek }, i) => ({ stage: rows[i], scope: rows[i], when: matchMedia('(max-width: 800px)'), name: fillText.slug, length, seek })),
    horizon(statement),
  ];
}

/** The same crest follows the introductory sweep and a fine pointer. The quote has
 * its own measured quiet zone, including when its line breaks change. */
function horizon(stage: HTMLElement): StageSequence {
  const quote = stage.querySelector<HTMLElement>('.craft-statement__quote')!;
  const length = 2.64;
  let ceiling = .3;
  let x = .5, y = 0, power = 0;
  let targetX = x, targetY = y, target = 0;
  let phase = 1;
  let frame = 0;
  const field = surface(stage, (cell, t) => {
    const { u, v } = cell;
    if (v >= ceiling) return 0;
    const pass = clamp(1 - Math.abs(u - (1.55 * t - .275)) * 3.8);
    const near = power * Math.exp(-((u - x) ** 2) * 37);
    const bend = .17 * Math.sin(8 * u - 5 * t) + .09 * Math.sin(14 * u + 2 * t);
    const centre = ceiling * (.43 + bend - .14 * pass + .38 * near * (y - .5));
    const intensity = .7 + .28 * pass + .55 * near;
    return ridge(cell, centre, .96 * ceiling, 4 * t + near) * intensity * clamp((1 - v / ceiling) * 3.8);
  });
  new ResizeObserver(() => {
    ceiling = quote.offsetTop / stage.clientHeight;
    field.paint(phase, 1, true);
  }).observe(stage);
  const tick = () => {
    x = mix(x, targetX, .16);
    y = mix(y, targetY, .16);
    power = mix(power, target, .13);
    const done = Math.abs(power - target) < .003 && (!target || Math.abs(targetX - x) + Math.abs(targetY - y) < .002);
    if (done) power = target;
    field.paint(phase, 1, true);
    frame = done ? 0 : requestAnimationFrame(tick);
  };
  const reset = () => {
    cancelAnimationFrame(frame);
    frame = power = target = 0;
    field.paint(phase, 1, true);
  };
  stage.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || reduced.matches) return;
    const box = stage.getBoundingClientRect();
    targetX = clamp((event.clientX - box.left) / box.width);
    targetY = clamp((event.clientY - box.top) / (box.height * ceiling));
    if (!power) x = targetX;
    target = 1;
    if (!frame) frame = requestAnimationFrame(tick);
  }, { passive: true });
  stage.addEventListener('pointerleave', () => {
    target = 0;
    if (power && !frame) frame = requestAnimationFrame(tick);
  });
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && power) reset(); }).observe(stage);
  reduced.addEventListener('change', reset);
  document.addEventListener('visibilitychange', reset);
  return {
    stage, scope: stage, name: 'craft', length, visible: .75, anytime: true,
    seek(time) {
      phase = progress(time, 0, length, glide);
      field.paint(phase);
    },
  };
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
      // Keep the title legible even when only its top is above the dock.
      words.style.opacity = rising.hidden ? '' : String(.42 * (1 - progress(time, 0, .2, snap)));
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
  const { ease } = defaults(pathDraw.params) as { ease: string };
  const pen = resolveEase(ease);
  const field = surface(stage, (cell, t) => {
    const { u, v } = cell;
    const delta = t * 1.4 - .2 - u;
    const centre = .31 + 2.72 * (u - .5) ** 2 + .08 * Math.sin(11 * delta) * clamp(1 - Math.abs(delta) * 4);
    const tip = clamp(1 - Math.hypot(delta * 6, v - centre) * 6);
    const wake = clamp(1 - Math.abs(delta - .06) * 8);
    return Math.max(tip, ridge(cell, centre, .6, 3 * t) * (.31 + .57 * clamp(delta * 12) + .4 * wake));
  });
  return {
    stage, name: pathDraw.slug, length: 2.79,
    seek: time => field.paint(progress(time, 0, 2.16, pen)),
  };
}

export function install(): StageSequence[] {
  const heading = document.querySelector<HTMLElement>('[data-install-title]');
  const ground = document.querySelector<HTMLElement>('[data-install-arc]');
  return heading && ground ? [title(heading), arc(ground)] : [];
}
