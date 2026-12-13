// Run from the repository root against a built preview. Uses the root's Playwright.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const url = process.argv[2] ?? 'http://127.0.0.1:4321/';
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const [width, height] of [[1440, 900], [390, 844]]) {
      const page = await browser.newPage({ viewport: { width, height }, isMobile: width === 390 });
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      const statement = page.locator('[data-craft-statement]');
      const check = async state => {
        const metrics = await statement.evaluate(stage => {
          const quote = stage.querySelector('p');
          const end = quote.querySelector('span');
          const byline = stage.querySelector('p + p');
          const style = getComputedStyle(quote);
          const size = parseFloat(style.fontSize);
          return [
            quote.offsetWidth, quote.offsetHeight, Math.round(size), Math.round(parseFloat(style.lineHeight)),
            style.fontFamily.includes('Aspekta'), style.fontWeight, +(parseFloat(style.letterSpacing) / size).toFixed(3),
            getComputedStyle(end).color, getComputedStyle(byline).color,
            quote.offsetWidth < 1000 || end.getClientRects()[0].left === quote.getBoundingClientRect().left,
          ];
        });
        const expected = width === 1440 ? [1000, 150, 40, 50, true, '300', -.028] : [326, 204, 26, 34, true, '300', -.025];
        assert.deepEqual(metrics, [...expected, 'rgb(156, 145, 138)', 'rgb(184, 173, 166)', true]);
        console.log(engine.name(), width, state, ...metrics);
      };
      // Observe animation itself. A reduced or paused matrix keeps a visible resting frame.
      await statement.evaluate(el => window.scrollBy({ top: el.getBoundingClientRect().top - innerHeight - 120, behavior: 'instant' }));
      const frame = () => statement.locator('canvas').evaluate(canvas => canvas.toDataURL());
      const changed = async expected => {
        const first = await frame();
        await page.waitForTimeout(240);
        assert.equal(first !== await frame(), expected);
      };
      await statement.locator('canvas').waitFor({ state: 'visible' });
      await statement.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.locator('[data-dock-playing]:not([hidden])', { hasText: 'craft' }).waitFor({ state: 'attached' });
      await check('playing');
      await changed(true);
      // Keep less than two thirds visible, within the pause range of the chapter player.
      await statement.evaluate(el => window.scrollBy({ top: el.getBoundingClientRect().top + el.offsetHeight * .42, behavior: 'instant' }));
      await page.locator('[data-dock-playing][hidden]').waitFor({ state: 'attached' });
      await check('paused');
      await changed(false);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await statement.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForFunction(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
      await page.mouse.move(width / 2, height / 3);
      await changed(false);
      await check('reduced');
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
