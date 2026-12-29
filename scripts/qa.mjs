// Optional browser QA. Install Playwright locally and start npm run dev first.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const width of [390, 768, 1440]) {
    const mobile = width === 390;
    const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: mobile });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400) errors.push(response.url());
    });
    await page.goto('http://127.0.0.1:4174/');
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(document.images, (image) => {
          image.loading = 'eager';
          return image.decode();
        })
      );
    });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await page.screenshot({ path: `qa-${width}.png`, fullPage: true });

    const robot = page.getByRole('button', { name: 'Say hello to Nomo' });
    const sound = page.getByRole('button', { name: 'Nomo’s voice' });
    assert.equal(await sound.getAttribute('aria-pressed'), 'false');
    if (mobile) {
      const menu = page.getByRole('button', { name: 'Navigation menu' });
      await menu.tap();
      await page.locator('header nav a[href="/team/"]').waitFor({ state: 'visible' });
      await page.keyboard.press('Escape');
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      await robot.tap();
    } else {
      await robot.hover();
      await page.getByText('Hi! I’m Nomo.', { exact: true }).waitFor();
      await robot.press('Enter');
    }
    await page.getByText('Hey there! I’m Nomo!', { exact: true }).waitFor();
    await sound.click();
    await page.waitForFunction(
      () =>
        document.querySelector('.mouth').style.transform || document.querySelector('.nomo.talking'),
      null,
      { timeout: 4000 }
    );
    await sound.click();
    assert.equal(await sound.getAttribute('aria-pressed'), 'false');

    for (const [filter, count] of [
      ['Apps', 2],
      ['Games', 4],
      ['All', 6]
    ]) {
      await page.getByRole('button', { name: filter, exact: true }).click();
      assert.equal(await page.locator('[data-kind]:visible').count(), count);
    }
    assert.deepEqual(errors, []);
    console.log(`Passed homepage checks at ${width}px`);
    await page.close();
  }
} finally {
  await browser.close();
}
