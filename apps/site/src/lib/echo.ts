import { resolveEase } from '../../../../src/core/ease.ts';
import { echo } from '../../../../src/primitives/type/echo.ts';
import { DEFAULT_TOKENS } from '../../../../src/tokens.ts';
import { beat, introFilm, type Copies } from './opening.ts';

/** Use the primitive directly, so the first screen needs neither the studio nor the film renderer. */
export function buildEcho(host: HTMLElement, copies: Copies) {
  const film = introFilm(copies);
  const layer = film.scenes[0].layers[0];
  const params = {
    ...Object.fromEntries(Object.entries(echo.params).map(([name, spec]) => [name, spec.default])),
    ...layer.params,
  };
  // The host supplies the page theme. A slower departure keeps all four outlines apart
  // on the way up. The untuned expressive.out has nearly settled by this point.
  const easeOverrides = { 'expressive.out': [.501, 0, .207, 1] as const };
  const ctx = {
    size: film.size, fps: film.fps, seed: 1, tokens: DEFAULT_TOKENS, slots: {}, easeOverrides,
    ease: (spec: Parameters<typeof resolveEase>[0]) => resolveEase(spec, easeOverrides),
  };
  host.replaceChildren();
  let compact = false;
  const wide = ctx.ease('expressive.out');
  const narrow = resolveEase([.62, 0, .1, 1]);
  const instance = echo.build(host, layer.props, params, {
    ...ctx,
    ease: spec => spec === 'expressive.out' ? x => compact ? narrow(x) : wide(x) : ctx.ease(spec),
  });
  const duration = echo.duration(layer.props, params, ctx);
  const outlines = [...host.querySelectorAll<HTMLElement>('[aria-hidden]')];
  const colours = ['#435392', '#657cc4', '#91a7f2', '#cad6ff'];
  // The library sets currentColor on transparent type. Give the outlines explicit
  // ink, with depth in the palette instead of applying the same falloff twice.
  outlines.forEach((span, i) => {
    const ink = colours[Math.round(i * (colours.length - 1) / (copies - 1))];
    span.style.setProperty('-webkit-text-stroke', 'max(1px, .007em) ' + ink);
  });

  return {
    duration,
    poster: copies * params.lag + .36,
    seek(time: number, portrait: boolean, shrink: number) {
      compact = portrait && shrink === 0;
      instance.seek(time);
      outlines.forEach((span, i) => {
        span.style.opacity = String(Math.min(1, Number(span.style.opacity) * (copies + 1) / (i + 1)));
      });
      // Follow the rising stack, then recenter on the solid title as it lands.
      const rise = beat(time, .1, .68) * (1 - beat(time, .68, duration));
      const lift = portrait ? .55 : .582;
      host.style.translate = `0 ${-rise * (lift + (.722 - lift) * shrink)}em`;
    },
  };
}
