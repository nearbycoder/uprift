// Black-box checks against a deployed game. No development globals, real
// player data, live account actions or privileged API calls are needed.
import { browse, launch, log, shot } from './browser.mjs';
import { touchDriver } from './touch-driver.mjs';
import assert from 'node:assert/strict';
import { revisions } from './revisions.ts';
process.env.BUILD = '1';
await browse(async (browser, base) => {
  const page = await browser.newPage({ viewport: { width: 1366, height: 865 }, reducedMotion: 'reduce' });
  const errors = log(page),
    calls = [];
  page.on('response', res => {
    if (res.url().startsWith(base)) calls.push(res.url().slice(base.length));
  });
  const release = revisions();
  await page.addInitScript(() => {
    const state = {
      index: 0,
      id: 'Xbox Wireless Controller',
      mapping: 'standard',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false, touched: false })),
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [state] });
    window.padSample = (id, level = 1) => {
      if (Array.isArray(id)) {
        state.axes = id;
        return;
      }
      const b = state.buttons[id];
      b.pressed = level > 0.5;
      b.touched = level > 0;
      b.value = level;
    };
  });
  const sample = async (code, amount = 1) =>
    page.evaluate(
      async ([id, n]) => {
        window.padSample(id, n);
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
      },
      [code, amount],
    );
  const tap = async id => {
    await sample(id);
    await sample(id, 0);
  };
  const screen = name => page.locator('#overlay[data-screen="' + name + '"]').waitFor({ state: 'attached' });
  const click = id =>
    page
      .locator('[data-act="' + id + '"]:visible')
      .first()
      .click();
  const low = !!process.env.SW;
  const options = (low ? '&q=0' : '') + (process.env.GL ? '&gl' : '');
  const suffix = low ? '-low' : '';
  const address = base + 'play/?mode=yard&controls=gamepad' + options;
  console.log('Loading', address);
  await launch(page, address, 'settings');
  assert.equal(await page.evaluate(() => typeof window.lab), 'undefined');
  for (const name of ['models/runner' + suffix + '.glb', 'models/yard' + suffix + '.glb', 'uprift.wasm']) {
    assert.ok(calls.includes(name + '?rev=' + release[name]), 'Missing current revision of ' + name);
  }
  await page.locator('.controller-dialog .controller').waitFor();
  for (const [width, height] of [
    [1366, 865],
    [683, 436],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await shot(page, 'release-controller-' + width);
    assert.equal(await page.locator('.controller [data-pad]').count(), 16);
    assert.ok(await page.locator('.controller-dialog').evaluate(b => b.scrollWidth <= b.clientWidth + 1));
    if (width === 683) {
      assert.ok(await page.locator('.controller-dialog').evaluate(b => b.scrollHeight <= b.clientHeight + 1));
      await click('pad-tuning');
      await page.locator('.response').waitFor();
      await click('pad-tuning');
    }
  }
  await page.setViewportSize({ width: 1366, height: 865 });
  await click('pad-test');
  await sample([0.72, 0.62, 0.6, -0.35]);
  await sample(7, 0.83);
  await sample(0);
  assert.match(await page.locator('.pad-readout').innerText(), /83%/);
  assert.equal(await page.locator('.controller .active').count(), 2);
  assert.deepEqual(await page.locator('.travel-meter output').allTextContents(), ['0%', '83%']);
  assert.ok(await page.locator('[data-act=vibrate]').isDisabled());
  await shot(page, 'release-live-test');
  await sample(0, 0);
  await sample(7, 0);
  await sample([0, 0, 0, 0]);
  await tap(9);
  await click('pad-bind/jump');
  await page.locator('[data-pad="2"]').click();
  assert.equal(await page.locator('[data-act="pad-bind/jump"]').getAttribute('data-bind-id'), '2');
  await click('bumper');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await screen('settings');
  assert.equal(await page.locator('[data-act="pad-bind/jump"]').getAttribute('data-bind-id'), '4');
  await click('pad-reset');
  await page.keyboard.press('Escape');
  if (await page.locator('#overlay[data-screen=pause]').count()) await click('back');
  await screen('play');
  await sample([0, -1, 0, 0]);
  await page.waitForFunction(() => document.querySelector('#timer')?.innerText !== '00:00.00');
  await sample(0);
  await page.waitForFunction(() => Number(document.getElementById('metres').textContent) >= 1);
  await shot(page, 'release-jump');
  await sample(0, 0);
  await sample([0, 0, 0, 0]);
  await tap(9);
  await screen('pause');
  console.log('Release models, controller display, saved remap, movement and jump passed.');
  await page.goto(base + '#community');
  await page.locator('#category').waitFor();
  if (process.env.UPRIFT_URL) {
    const loaded = page.waitForResponse(r =>
      r.url().startsWith('https://api.github.com/repos/nearbycoder/uprift/issues?'),
    );
    await page.click('#public-ranks');
    const feed = await loaded;
    assert.equal(feed.status(), 200);
    assert.equal(feed.request().method(), 'GET');
    assert.ok(Array.isArray(await feed.json()));
    console.log('GitHub board loaded without signing in.');
  }
  await launch(page, base + 'play/?challenge=turntable' + options, 'play');
  await page.keyboard.press('Escape');
  await screen('pause');
  await click('edit');
  await screen('editor');
  assert.equal(await page.locator('[data-ed=title]').inputValue(), 'Last Train East');
  await click('ed/kit');
  await page.locator('.kit-list img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
  console.log('Featured challenge and all Studio tiles loaded.');
  await page.close();
  if (browser.browserType().name() === 'chromium') {
    const mobile = await browser.newPage({
      viewport: { width: 844, height: 390 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 1,
    });
    log(mobile, errors);
    const { down, move, up, center, act } = await touchDriver(mobile);
    await launch(mobile, base + 'play/?mode=yard&q=0' + (process.env.GL ? '&gl' : ''), 'play');
    await mobile.locator('#stick').waitFor();
    const stick = await center('#stick'),
      jump = await center('[data-touch=jump]'),
      grip = await center('[data-touch=grip]');
    await down(1, stick);
    await move(1, { x: stick.x, y: stick.y - stick.w * 0.51 });
    await down(2, { x: 440, y: 152 });
    await move(2, { x: 469, y: 161 });
    await mobile.waitForFunction(() => parseFloat(document.querySelector('#speed').textContent) > 0.6);
    await up(2);
    await down(3, grip);
    await move(3, jump);
    await mobile.waitForFunction(() => Number(document.getElementById('metres').textContent) >= 1);
    for (const key of ['grip', 'jump'])
      assert.equal(await mobile.locator('[data-touch=' + key + '].down').count(), 1);
    await shot(mobile, 'release-touch');
    await up(3);
    await up(1);
    await act('pause');
    await act('settings');
    await act('tab/Controls');
    await act('controls/gamepad');
    await mobile.setViewportSize({ width: 683, height: 436 });
    await mobile.locator('.controller-dialog').waitFor();
    await shot(mobile, 'release-disconnected');
    await act('pad-bind/jump');
    await mobile.locator('[data-pad="2"]').tap();
    assert.equal(await mobile.locator('[data-act="pad-bind/jump"]').getAttribute('data-bind-id'), '2');
    await act('pad-reset');
    await act('controls/touch');
    await mobile.locator('label:has([data-setting=leftHanded])').tap();
    await act('back');
    await act('back');
    await mobile.locator('#touch.mirrored').waitFor();
    assert.ok((await center('#stick')).x > 341);
    console.log(
      'Multi-touch move, look, Grab into Jump, mirrored layout and tap-to-assign without a gamepad passed.',
    );
  }
  assert.deepEqual(errors, []);
});
