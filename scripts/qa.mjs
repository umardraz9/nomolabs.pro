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
      const original = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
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
    await page.goto(process.env.QA_URL || `http://127.0.0.1:${process.env.PORT || 4174}/`);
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

    const robot = page.locator('.nomo');
    const sound = page.locator('.sound');
    assert.equal(await sound.getAttribute('aria-pressed'), 'false');
    if (mobile) {
      const menu = page.getByRole('button', { name: 'Navigation menu' });
      await menu.tap();
      await page.locator('header nav a[href="/team/"]').waitFor({ state: 'visible' });
      await page.keyboard.press('Escape');
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    }

    const run = page.locator('.dash');
    await page.waitForFunction(() => document.querySelector('.nomo').dataset.pose === 'run');
    if (mobile) await run.tap();
    else await run.click();
    await page.waitForFunction(() => document.querySelector('.nomo').dataset.pose === 'sprint');
    await page.waitForFunction(() => !document.querySelector('.dash.fast'));
    if (!mobile) {
      await robot.hover();
      await page.waitForFunction(() => document.querySelector('.nomo').dataset.pose === 'wave');
    }
    assert.equal(await page.evaluate(() => window.played.length), 0);
    if (mobile) await robot.tap();
    else await robot.press('Enter');
    await page.waitForFunction(() => window.played.includes('/assets/playroom/intro.mp3'));
    const guide = page.locator('#nomo-guide');
    assert.equal(await guide.getAttribute('data-page'), 'intro');
    await guide.locator('.guide-sound').click();
    assert.equal(await sound.getAttribute('aria-pressed'), 'false');
    await guide.locator('[data-view=studio]').click();
    assert.equal(await guide.locator('img').count(), 4);
    await guide.locator('.guide-back').click();
    await guide.locator('[data-view=super-tasker]').click();
    const guideLink = () => guide.locator('.guide-visit').evaluate((link) => link.href);
    assert.equal(await guideLink(), new URL('/super-tasker/', page.url()).href);
    const games = new Set();
    for (let i = 0; i < 6; i++) {
      await guide.locator('[data-view=pick]').click();
      const slug = await guide.getAttribute('data-page');
      games.add(slug);
      assert.equal(await guideLink(), new URL('/games/' + slug + '/', page.url()).href);
      await guide.locator('img').evaluate((img) => img.decode());
    }
    assert.equal(games.size, 6);
    await page.keyboard.press('Escape');
    assert.equal(await guide.isHidden(), true);
    await page.locator('.mint').click();
    await page.locator('.apricot').click();
    assert.equal(await page.locator('.shell[data-form=friend]').count(), 2);
    await page.locator('.replay').click();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => document.querySelector('.dash').disabled);
    assert.equal(await robot.locator('.float').isVisible(), true);
    assert.equal(await page.evaluate(() => window.played.length), 1);
    assert.equal(
      await page.locator('.task-play').getAttribute('href'),
      'https://play.google.com/store/apps/details?id=com.reallifequest.app'
    );
    assert.equal(
      await page.locator('.task-actions .button').getAttribute('href'),
      '/super-tasker/'
    );
    const jet = page.locator('.choice[href="/games/missile-dodge/"] img');
    assert.ok(
      await jet.evaluate((img) => img.naturalWidth === img.naturalHeight && img.naturalWidth > 0)
    );

    for (const [filter, count] of [
      ['Apps', 2],
      ['Games', 6],
      ['All', 8],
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
