// Optional browser QA. Install Playwright locally and start npm run dev first.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const width of [390, 768, 1440]) {
    const mobile = width === 390;
    const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: mobile });
    await page.addInitScript(() => {
      window.played = [];
      let blockFirstPlay = innerWidth === 768;
      const original = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        // Cover the first-visit audio prompt even when headless Chrome allows autoplay.
        if (blockFirstPlay) {
          blockFirstPlay = false;
          return Promise.reject(new DOMException('Needs a gesture', 'NotAllowedError'));
        }
        return original.call(this).then(() => {
          window.played.push(new URL(this.src).pathname);
        });
      };
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400) errors.push(response.url());
    });
    await page.goto(`http://127.0.0.1:${process.env.PORT || 4174}/`);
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
      await page.waitForFunction(() =>
        document.querySelector('.bubble').textContent.startsWith('Hi!')
      );
      await page.waitForFunction(() =>
        document.querySelector('.bubble button, .sound[aria-pressed="true"]')
      );
      if (width === 768) {
        await page.getByRole('button', { name: 'Click to hear me' }).click();
      } else if (await page.locator('.bubble button').count()) {
        await robot.press('Enter');
      }
    }
    await page.waitForFunction(() => window.played.length === 1, null, { timeout: 4000 });
    assert.equal(await page.evaluate(() => window.played[0]), '/assets/playroom/hi.mp3');
    assert.equal(await sound.getAttribute('aria-pressed'), 'true');
    for (const part of ['.arm', '.glove', '.mouth']) {
      assert.equal(await robot.locator(part).evaluate((el) => el.getAnimations().length), 1);
    }
    await page.mouse.move(1, 1);
    await page.waitForFunction(() => !document.querySelector('.glove').getAnimations().length);
    if (mobile) {
      await robot.tap();
      await page.getByText('Hey there! I’m Nomo!', { exact: true }).waitFor();
    } else {
      await robot.hover();
      await page.getByText('Hi!', { exact: true }).waitFor();
    }
    await page.waitForFunction(() => window.played.length === 2, null, { timeout: 4000 });
    assert.equal(
      await page.evaluate(() => window.played[1]),
      mobile ? '/assets/playroom/hello.mp3' : '/assets/playroom/hi.mp3'
    );
    await sound.click();
    assert.equal(await sound.getAttribute('aria-pressed'), 'false');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await robot.hover();
    await page.getByText('Hi!', { exact: true }).waitFor();
    assert.equal(await robot.evaluate((el) => el.getAnimations({ subtree: true }).length), 0);
    assert.equal(await page.evaluate(() => window.played.length), 2);

    for (const [filter, count] of [
      ['Apps', 2],
      ['Games', 6],
      ['All', 8]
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
