// Optional browser checks. Install Playwright locally and run npm run dev first.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { releases } from '../src/games.mjs';
const team = JSON.parse(await readFile(new URL('../src/team.json', import.meta.url), 'utf8'));
const base = `http://127.0.0.1:${process.env.PORT || 4174}`;
const sitemap = await (await fetch(base + '/sitemap.xml')).text();
const paths = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => new URL(m[1]).pathname);
const missing = ['/missing-test-route', '/blog/not-a-real-story'];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
const makePage = async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(5500);
  page.on('pageerror', (e) => errors.push([page.url(), e.message]));
  page.on('response', (r) => {
    if (r.status() >= 400 && !missing.includes(new URL(r.url()).pathname))
      errors.push([r.url(), r.status()]);
  });
  // Test copy controls without overwriting a real clipboard.
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (str) => {
          window.copied = str;
        }
      }
    })
  );
  return page;
};
async function widths(page, route) {
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(() => document.fonts.ready);
    const issue = await page.evaluate(() => {
      const root = document.documentElement;
      if (root.scrollWidth > innerWidth)
        return [
          root.scrollWidth,
          ...[...document.querySelectorAll('body *')]
            .filter((x) => x.getBoundingClientRect().right > innerWidth + 1)
            .slice(0, 6)
            .map((x) => x.tagName + '.' + x.className)
        ];
      return null;
    });
    if (issue) errors.push([route, width, issue]);
  }
}
async function visit(path) {
  const page = await makePage();
  try {
    const result = await page.goto(base + path);
    assert.equal(result.status(), missing.includes(path) ? 404 : 200, path);
    assert.equal(await page.locator('link[href="/playroom.css"]').count(), 1, path);
    if (path !== '/admin/') {
      assert.equal(await page.locator('main h1').count(), 1, path);
      assert.equal(await page.locator('header nav,.site-footer').count(), 2, path);
      const broken = await page.evaluate(() =>
        [...document.querySelectorAll('a[href^="#"]')]
          .map((a) => a.hash)
          .filter((h) => h && !document.getElementById(h.slice(1)))
      );
      if (broken.length) errors.push([path, broken]);
      if (!missing.includes(path))
        assert.equal(
          new URL(await page.locator('link[rel=canonical]').getAttribute('href')).pathname,
          path
        );
    }
    await widths(page, path);
    if (path !== '/admin/') {
      const menu = page.locator('header .menu');
      await menu.click();
      await page.locator('header a[href="/team/"]').waitFor();
      await page.keyboard.press('Escape');
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    }
    console.log('Checked', path);
  } catch (e) {
    errors.push([path, e.message.slice(0, 260)]);
  } finally {
    await page.close();
  }
}
async function checkGames(page, open) {
  await open('/');
  await page.getByRole('button', { name: 'Games', exact: true }).click();
  const games = await page
    .locator('a[data-kind="game"]:visible')
    .evaluateAll((links) => links.map((a) => a.pathname));
  const guides = [
    ...releases,
    { slug: 'the-last-caravan', story: 'the-last-caravan-outfitter', gamepix: 'the-last-caravan' },
    { slug: 'alphabet-beach', story: 'alphabet-beach-follow-the-cat' }
  ];
  assert.equal(games.length, guides.length);
  for (const { slug, story, gamepix, itch, shots } of guides) {
    const path = '/games/' + slug + '/';
    assert.ok(games.includes(path) && paths.includes(path));
    assert.ok(paths.includes('/blog/' + story));
    await open(path);
    await page.locator('.sky a[href="https://nomolabs.itch.io/' + (itch || slug) + '"]').waitFor();
    if (gamepix)
      await page.locator('.sky a[href="https://www.gamepix.com/play/' + gamepix + '"]').waitFor();
    if (shots) {
      const reel = page.locator('.reel');
      const items = reel.locator('.reel-strip a');
      assert.equal(await items.count(), shots.length);
      await reel.locator('img[loading="lazy"]').evaluateAll((imgs) =>
        Promise.all(
          imgs.map((img) => {
            img.loading = 'eager';
            return img.decode();
          })
        )
      );
      await items.last().click();
      await reel.locator('.reel-view').click();
      const modal = reel.locator('dialog[open]');
      await modal.locator('[data-step="1"]').click();
      for (const [, caption] of shots) {
        const image = modal.locator('img');
        assert.equal(await image.getAttribute('alt'), caption);
        await image.evaluate((img) => img.decode());
        await page.keyboard.press('ArrowRight');
      }
      await page.keyboard.press('Escape');
      assert.equal(await modal.count(), 0);
      assert.equal(await items.first().getAttribute('aria-current'), 'true');
    }
    await page.locator('.guide a[href="/blog/' + story + '"]').click();
    await page.locator('#article-body a[href="' + path + '"]').waitFor();
    await page.locator('#article-cover, #article-body img').evaluateAll((items) =>
      Promise.all(
        items.map((img) => {
          img.loading = 'eager';
          return img.decode();
        })
      )
    );
    assert.ok((await page.locator('#article-body h2').count()) >= 3);
  }
}
async function interactions(width) {
  const page = await makePage();
  const open = async (path) => {
    await page.goto(base + path);
    await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  };
  await page.setViewportSize({ width, height: 860 });
  await checkGames(page, open);
  await open('/team/');
  assert.equal(await page.locator('.sky img').count(), 0);
  await page.locator('.sky a[href="#roles"]').click();
  const cards = page.locator('#roles article');
  assert.deepEqual(
    await cards.locator('h3').allTextContents(),
    team.map((p) => p.name)
  );
  assert.deepEqual(
    await cards.locator('.job').allTextContents(),
    team.map((p) => p.role)
  );
  assert.equal(await cards.locator('.portrait img').count(), team.length);
  await cards
    .locator('.portrait img')
    .evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
  assert.equal(
    await page.locator('#roles').evaluate((el) => el.getBoundingClientRect().top < 100),
    true
  );
  await open('/contact/');
  await page.locator('[data-copy-email]').click();
  assert.equal(await page.evaluate(() => window.copied), 'support@nomolabs.pro');
  await page.locator('summary').first().click();
  assert.equal(await page.locator('details[open]').count(), 1);
  await open('/blog/');
  await page.locator('#blog-filters button').nth(1).click();
  await page.waitForFunction(
    () => document.querySelector('#blog-filters .selected')?.textContent !== 'All'
  );
  await page.locator('#blog-filters button').first().click();
  const search = page.locator('#blog-search-input');
  await search.fill('doesnotmatchanythinghere');
  await page.locator('.blog-empty').waitFor();
  await search.fill('');
  await page.locator('.blog-featured-card').click();
  await page.locator('#copy-article-link').click();
  assert.equal(await page.evaluate(() => window.copied), page.url());
  await page.locator('.toc-list a').last().click();
  await page.waitForFunction(
    () => parseFloat(document.querySelector('#read-progress-bar').style.width) > 0
  );
  await open('/games/the-last-caravan/');
  await page.locator('[data-chapter="2"] summary').click();
  await page.waitForFunction(() =>
    document.querySelector('#chapter-art').src.endsWith('chapter-2.webp')
  );
  await page.locator('[data-gallery]').first().click();
  await page.locator('#gallery-dialog[open]').waitFor();
  await page.keyboard.press('Escape');
  await open('/games/alphabet-beach/');
  await page.locator('details[data-activity=ocean] summary').click();
  await page.locator('figure[data-activity=ocean]').waitFor();
  await page
    .locator('.beach-stack')
    .evaluate((s) => scrollTo(0, scrollY + s.getBoundingClientRect().top + innerHeight));
  await page.waitForFunction(
    () => Math.abs(document.querySelector('.beach-stack-stage').getBoundingClientRect().top) < 2
  );
  await page.locator('.beach-stack-controls a').click();
  await page.locator('.beach-screenshot-category summary').first().click();
  assert.equal(await page.locator('.beach-gallery-grid a').count(), 112);
  await page.locator('.beach-gallery-grid a').first().click();
  await page.locator('.beach-lightbox[open]').waitFor();
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.beach-stack').waitFor({ state: 'hidden' });
  await open('/super-tasker/');
  await page.locator('[data-move="1"]').click();
  await page.locator('[data-slide="1"][aria-current="true"]').waitFor();
  const preview = page.locator('.devices .phone').last();
  await preview.click();
  await page.locator('[data-slide="3"][aria-current="true"]').waitFor();
  const phoneImages = page.locator('.devices .phone, .carousel-stage .phone');
  assert.equal(await phoneImages.count(), 12);
  await phoneImages.evaluateAll(async (frames) => {
    for (const frame of frames) {
      const screen = frame.querySelector('.screen');
      const image = screen.querySelector('img');
      image.loading = 'eager';
      await image.decode();
      const ratio = frame.offsetWidth / frame.offsetHeight;
      if (
        ratio < 0.54 ||
        ratio > 0.57 ||
        screen.offsetLeft !== 0 ||
        screen.offsetWidth !== frame.clientWidth ||
        screen.offsetHeight > frame.clientHeight ||
        Math.abs(
          image.offsetWidth / image.offsetHeight - image.naturalWidth / image.naturalHeight
        ) > 0.01
      ) {
        throw new Error('Incorrect phone fit for ' + image.src);
      }
    }
  });
  await page.locator('[data-slide="5"]').click();
  await page.locator('.phone.active .screen-tall').waitFor();
  await page.locator('.shot').first().click();
  await page.locator('#lightbox[open]').waitFor();
  await page.locator('#lightbox .close').click();
  await page.locator('#lightbox').waitFor({ state: 'hidden' });
  await page.close();
  console.log('Interactions passed at', width);
}
async function editor() {
  // Use a browser-only fixture. No credentials, mutations or private posts are needed.
  const page = await makePage();
  const { posts } = await (await fetch(base + '/api/posts')).json();
  await page.route('**/api/**', (route) => {
    assert.equal(route.request().method(), 'GET');
    return route.fulfill({
      json: route.request().url().includes('/auth')
        ? { authenticated: true, storageMode: 'local' }
        : { posts }
    });
  });
  await page.goto(base + '/admin/');
  await page.locator('#studio-shell').waitFor();
  await page.waitForFunction(() => document.querySelector('#field-title').value);
  await widths(page, 'Blog Studio');
  for (const view of ['categories', 'media', 'settings', 'editor']) {
    await page.locator(`[data-view="${view}"]`).first().click();
    await page.locator('#view-' + view).waitFor();
    await widths(page, 'Blog Studio ' + view);
  }
  await page.close();
  console.log('Checked editor using public stories as test data');
}
try {
  const queue = [...paths, '/admin/', ...missing];
  async function worker() {
    while (queue.length) await visit(queue.shift());
  }
  await Promise.all([worker(), worker()]);
  for (const width of [1440, 390])
    await interactions(width).catch((e) => errors.push([width, e.message.slice(0, 470)]));
  await editor().catch((e) => errors.push(['editor', e.message.slice(0, 400)]));
  assert.deepEqual(errors, []);
  console.log('All page checks passed.');
} finally {
  await browser.close();
}
