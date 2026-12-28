import { browse, log, shot, sheet } from './browser.mjs';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const screens = [
  [1440, 900],
  [1280, 720],
  [1680, 1000],
  [1024, 768],
  [820, 1180],
  [683, 438],
  [390, 844],
  [360, 740],
  [320, 582],
];
await browse(async (browser, url) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const errors = log(page);
  const assets = [];
  page.on('response', r => {
    if (['media', 'image'].includes(r.request().resourceType())) assets.push(r.url().replace(url, ''));
  });
  const go = async () => {
    await page.goto(url);
    await page.waitForSelector('#roster button');
    await page.evaluate(() => document.fonts.ready);
  };
  await go();
  console.log('initial', assets.join(' '));
  const sizes = [];
  for (const [w, h] of screens) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => scrollTo(0, 0));
    const name = 'cover-' + w;
    await shot(page, name);
    const viewport = await page.evaluate(() => {
      const boxes = s => document.querySelector(s).getBoundingClientRect();
      return {
        width: document.documentElement.scrollWidth,
        top: Math.round(boxes('.eyebrow').top),
        bottom: Math.round(boxes('.hero').bottom),
        cta: Math.round(boxes('.actions').bottom),
        nav: Math.round(boxes('.masthead').height),
        clip: !![...document.querySelectorAll('.hero-copy *')].filter(
          x => x.getBoundingClientRect().right > innerWidth + 0.5,
        ).length,
      };
    });
    console.log(w, viewport);
    assert.equal(viewport.clip, false);
    assert.equal(viewport.width, w);
    if (!process.env.HEADLESS_CI) sizes.push(name);
  }
  if (!process.env.HEADLESS_CI) {
    await sheet(sizes.slice(0, 6), 'covers', 540, 2);
    await sheet(sizes.slice(6), 'mobiles', 337, 3);
  }
  if (process.env.COVERS) return;
  const names = ['world', 'movement', 'couriers', 'modes', 'community'];
  for (const [width, height] of [
    [1440, 950],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    for (const name of names) {
      await page.evaluate(n => document.getElementById(n).scrollIntoView(), name);
      await page.waitForTimeout(90);
      await shot(page, 'site-' + name + width);
    }
    await sheet(
      names.map(n => 'site-' + n + width),
      'sections-' + width,
      width === 390 ? 318 : 530,
      width === 390 ? 3 : 2,
    );
  }
  assert.deepEqual(errors, []);
});
