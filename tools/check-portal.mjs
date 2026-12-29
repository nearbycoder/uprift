import { browse, log, shot } from './browser.mjs';
import assert from 'node:assert/strict';

await browse(async (browser, url) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 826 } });
  const errors = log(page),
    initial = [];
  let preload = true;
  page.on('request', request => {
    if (preload && /\.glb|\.mp[34]|\.webm|\.wasm/.test(request.url())) initial.push(request.url());
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.locator('#roster button').first().waitFor();
  assert.deepEqual(initial, [], 'only the site should load');
  preload = false;
  const click = k => page.locator(k).first().click();
  const escape = async () => {
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('dialog').open);
  };
  await click('#sound');
  await page.waitForSelector('#sound[aria-pressed="true"]');
  await click('#watch');
  await page.waitForFunction(() => document.querySelector('#content video')?.currentTime > 0.2);
  const film = await page.locator('#content video').evaluate(v => [v.duration, v.videoWidth, v.currentSrc]);
  console.log('Trailer', film);
  assert.ok(Math.abs(film[0] - 30) < 0.18 && film[1] >= 1280);
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false');
  await escape();
  await page.waitForSelector('#sound[aria-pressed="true"]');
  await click('#sound');
  for (let j = 0; j < 10; j++) {
    await page.locator('#regions button').nth(j).click();
    const img = await page.locator('#view').evaluate(async e => {
      await e.decode();
      return [e.alt, e.naturalWidth, e.naturalHeight];
    });
    assert.equal(img[1], 1920);
    assert.equal(img[2], 1080);
    assert.equal(
      await page.locator('#signal-lesson').getAttribute('href'),
      new URL(url + 'play/?demo=signal-' + (j + 1)).pathname + '?demo=signal-' + (j + 1),
    );
  }
  await click('#region-photo');
  assert.match(await page.locator('.gallery-caption strong').innerText(), /final horizon/i);
  await page.keyboard.press('ArrowRight');
  assert.match(await page.locator('.gallery-caption strong').innerText(), /morning post/i);
  await page.keyboard.press('ArrowLeft');
  await escape();
  console.log('All regions and gallery navigation passed.');
  await click('#signal-lesson');
  const district = page.frameLocator('#content iframe');
  await district.locator('[data-act=try-here]').waitFor({ timeout: 60000 });
  await district.locator('[data-act=playback]').click();
  await district.locator('[data-act=chapter-next]').click();
  await district.locator('[data-act=try-here]').click();
  await district.locator('[data-practice-status]').waitFor();
  assert.match(await page.locator('#lightbox .bar').innerText(), /paper fleet/i);
  await click('#lightbox .close');
  await page.waitForFunction(() => !document.querySelector('#lightbox iframe'));
  console.log('All ten practice links and embedded Final Horizon takeover passed.');
  for (const device of ['keyboard', 'touch', 'gamepad']) {
    await click('[data-device="' + device + '"]');
    assert.ok(await page.locator('.combination kbd').count());
  }
  for (let i = 0; i < 8; i++) {
    await page.locator('#techniques>button').nth(i).click();
    await page.waitForFunction(() => {
      const c = document.getElementById('move-clip');
      return c.readyState >= 2 && c.currentTime > 0 && !c.paused;
    });
    assert.ok(await page.locator('.combination .xbox').count());
  }
  console.log('All eight videos decoded with input prompts.');
  await click('#clip-play');
  assert.ok(await page.locator('#move-clip').evaluate(c => c.paused));
  await click('#demo');
  const frame = page.frameLocator('#content iframe');
  await frame.locator('#hud').waitFor({ timeout: 60000, state: 'attached' });
  await frame.locator('#game').focus();
  await page.keyboard.down('w');
  await page.waitForTimeout(600);
  await page.keyboard.up('w');
  await frame.locator('#overlay[data-screen=play]').waitFor({ state: 'attached' });
  await shot(page, 'embedded');
  await click('#lightbox .close');
  await page.waitForFunction(() => !document.querySelector('#lightbox iframe'));
  console.log('Embedded browser game launched and unloaded.');
  for (let i = 0; i < 10; i++) {
    await page.locator('#roster button').nth(i).click();
    const colours = page.locator('#dyes button');
    for (let j = 0; j < (await colours.count()); j++) {
      await colours.nth(j).click();
      await page.locator('#costume').evaluate(e => e.decode());
    }
  }
  console.log('All couriers and dye previews loaded.');
  for (let i = 0; i < 10; i++) {
    await page.locator('#format-list button').nth(i).click();
    assert.ok(await page.locator('#format-summary a').getAttribute('href'));
  }
  await page.selectOption('#category', 'speed');
  assert.equal(await page.inputValue('#level'), 'Merciless');
  assert.equal(await page.inputValue('#guide'), '0');
  await click('#credits');
  await escape();
  await page.setViewportSize({ width: 390, height: 844 });
  await click('#nav-trigger');
  await click('#nav a[href="#couriers"]');
  await page.waitForFunction(
    () => location.hash === '#couriers' && !document.querySelector('#nav-trigger[aria-expanded=true]'),
  );
  await click('#kit-link');
  await page.waitForSelector('#hud', { state: 'attached', timeout: 60000 });
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('uprift.player.v1')).dress.courier),
    9,
  );
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('uprift.player.v1')).dress.items.shell),
    5,
  );
  console.log('The mobile wardrobe link opened the right outfit in the game.');
  assert.deepEqual(errors, []);
});
