// Run from the repository root against a built preview. Uses the root's Playwright.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { expect } from 'playwright/test';

const url = new URL('#intro-end', process.argv[2] ?? 'http://127.0.0.1:4321/');
const note = 'The current npm release of Motion (0.4.1) renders this film without the echo outlines.';
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const [width, height] of [[1440, 900], [1366, 650], [390, 844], [343, 640], [320, 568]]) {
      const phone = width < 800;
      const page = await browser.newPage({ viewport: { width, height }, isMobile: phone, hasTouch: phone });
      await page.goto(url.href);
      await page.evaluate(() => document.fonts.ready);
      const source = page.getByRole('link', { name: 'Film source', exact: true });
      const message = page.getByText(note, { exact: true });
      const status = page.locator('.intro-copy [role="status"]');
      await expect(status).toBeEmpty();
      await expect(message).toBeInViewport({ ratio: 1 });
      await expect(source).toHaveAccessibleDescription(note);
      const box = await message.boundingBox();
      const preview = await page.locator('.intro-preview').boundingBox();
      assert.ok(phone ? box.y + box.height <= preview.y : box.x + box.width <= preview.x);
      for (const copies of [4, 6]) {
        const activate = element => phone ? element.tap() : element.press('Enter');
        if (copies === 6) await activate(page.getByRole('button', { name: '6', exact: true }));
        const [download] = await Promise.all([page.waitForEvent('download'), activate(source)]);
        await expect(status).toHaveText('Download started.');
        if (!phone) await expect(source).toBeFocused();
        assert.equal(download.suggestedFilename(), 'intro.film.json');
        const film = JSON.parse(await readFile(await download.path(), 'utf8'));
        const [layer] = film.scenes[0].layers;
        assert.equal(layer.use, 'type/echo');
        assert.equal(layer.params.copies, copies);
        assert.equal(layer.params.lag, 0.08);
        await expect(message).toBeVisible();
        await expect(source).toHaveAccessibleDescription(note);
      }
      console.log(engine.name(), width, 'visible note and 4/6 downloads passed');
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
