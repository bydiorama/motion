/** Craft and Install: the prompts become rules, then the title rises and the arc draws. */
import { progress, resolveEase } from '../../../../src/core/ease.ts';
import { pathDraw } from '../../../../src/primitives/fx/path-draw.ts';
import { fillLevel, fillShares, fillText } from '../../../../src/primitives/type/fill-text.ts';
import { maskReveal } from '../../../../src/primitives/type/mask-reveal.ts';
import { reduced } from './motion';
import type { StageSequence } from './player';
import { clamp } from './position';
import { all, context, defaults, even, glide, mix, snap, wake } from './stagecraft';
import { blue, copper, glow, scatter } from './grounds';
import { surface } from './tiles';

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
  const phone = matchMedia('(max-width: 800px)');
  let mobile = phone.matches;
  let ceiling = .3;
  let x = .5, y = 0, power = 0;
  let targetX = x, targetY = y, target = 0;
  let phase = 1;
  let frame = 0;
  const field = surface(stage, (cell, t) => {
    const { u, v } = cell;
    if (cell.y >= ceiling) return 0;
    // On the narrow crop the same sweep crosses the frame faster, cresting at
    // the upper right before its darker wake passes over the last columns.
    const pass = mobile ? 1.375 * t - .1875 - u + .018 * Math.sin(9 * v)
      : 1.16 * t - .08 - cell.x + .02 * Math.sin(8 * v);
    const near = power * glow((cell.x - x) * 7);
    const depth = Math.max(0, v - near * (.026 + .054 * y));
    const flare = mobile
      ? .43 * glow(pass / .066) - .18 * glow((pass - .113) / .095) + .084 * clamp(128 * Math.min(t, 1 - t))
      : (.45 * glow(pass / .075) - .16 * glow((pass - .09) / .095)) * clamp(16 * Math.min(t, 1 - t));
    const heat = clamp(.12 + 1.65 * u) * (1 + flare + near * .23);
    const light = mobile
      ? 3.49 * glow(depth / .235) + .98 * glow(depth / .026) + 1.1 * glow(depth / .48)
      : 4.08 * glow(depth / .254) + 1.45 * glow(depth / .023) + .73 * glow(depth / .41);
    return scatter(cell, heat * light * clamp((ceiling - cell.y) * (mobile ? 32 : 12)), 1.75);
  }, { colors: copper, aspect: 2560 / 1056, position: 'top' });
  new ResizeObserver(() => {
    mobile = phone.matches;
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
      phase = mix(progress(time, 0, length, glide), clamp(time / length), mobile ? 0 : .45);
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
    const d = v - (.946 - .635 * u - .04 * u * u + .612 * u ** 3);
    const ends = clamp((u - .081) * 8.5) * clamp((.967 - u) * 8);
    const light = 1.16 * glow(d / .176) + 2.11 * glow((d - .026) / .071)
      + 1.49 * glow(d / .025) + 3.62 * glow(d / .009);
    const behind = (t * (cell.columns + 8) - 4) - cell.col;
    const wake = behind > 0 ? Math.sin(behind * .48) * clamp(1 - behind / 20) : 0;
    const tip = 1.1 - Math.hypot(behind, d * 90) * .22;
    const level = light * (mix(.31, 1, clamp(behind / 3 + .5)) + wake * .28);
    const fade = clamp(cell.y * 6) * clamp((1 - cell.y) * 10);
    // The soft blue light reaches beyond the broken outer edge of the white line.
    const halo = .093 * glow((d - .007) / .119) * clamp(u * 6) * clamp((1 - u) * 6);
    return fade * (halo + Math.max(scatter(cell, level * ends, 1.57), ends * tip));
  }, { colors: blue, aspect: 1440 / 900, position: 'bottom' });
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
