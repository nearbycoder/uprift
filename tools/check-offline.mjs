import assert from 'node:assert/strict';
import { browse, launch, log, shot } from './browser.mjs';
process.env.BUILD = '1';
await browse(async (browser, root) => {
  if (!process.env.UPRIFT_URL && browser.browserType().name() === 'chromium') {
    // Corrupt one response on purpose. The browser's integrity check should
    // reject it, retries should be bounded and no partial game should survive.
    const staging = await browser.newContext(),
      probe = await staging.newPage();
    let attempts = 0;
    await staging.route('**/audio/19.mp3?*', async route => {
      if (!route.request().serviceWorker()) return route.continue();
      attempts++;
      if (attempts <= 3)
        return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'stale release' });
      if (attempts === 4) return route.abort('failed');
      return route.continue();
    });
    await launch(probe, root + 'play/?mode=yard&q=0', 'play');
    await probe.keyboard.press('Escape');
    await probe.locator('[data-act=settings]:visible').first().click();
    const toggle = probe.locator('[data-act=offline]:visible');
    await toggle.click();
    await probe.waitForFunction(
      () => document.querySelector('#offline p')?.textContent.includes('could not be verified'),
      undefined,
      { timeout: 30000 },
    );
    assert.equal(attempts, 3);
    assert.ok(
      await probe.evaluate(async () => !(await caches.keys()).some(key => key.startsWith('uprift-offline-'))),
    );
    await toggle.click();
    await probe.waitForFunction(
      () => document.querySelector('#offline button')?.textContent === 'Remove offline copy',
      undefined,
      { timeout: 30000 },
    );
    assert.equal(attempts, 5);
    console.log('Refused stale files, discarded the partial copy and recovered from a dropped request.');
    await staging.close();
  }
  const page = await browser.newPage({ viewport: { width: 1270, height: 830 } });
  const context = page.context(),
    errors = log(page),
    missing = [];
  page.on('requestfailed', request => {
    console.error('request failed', request.url(), request.failure());
    if (!request.url().includes('worker.js')) missing.push(request.url());
  });
  const click = name =>
    page
      .locator('[data-act="' + name + '"]:visible')
      .first()
      .click();
  const address = root + 'play/';
  console.log('Release at', address);
  await launch(page, address + '?mode=yard&q=0', 'play');
  assert.equal(await page.evaluate(() => !!navigator.serviceWorker.controller), false);
  await page.keyboard.press('Escape');
  await click('settings');
  await page.waitForSelector('#offline:visible');
  await click('offline');
  try {
    await page.waitForFunction(
      () => document.querySelector('#offline button').textContent === 'Remove offline copy',
      undefined,
      { timeout: 80000 },
    );
  } catch (e) {
    console.error(await page.locator('#offline').innerText());
    throw e;
  }
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const before = await page.evaluate(async () => {
    const id = (await caches.keys()).find(k => k.startsWith('uprift-offline-'));
    const requests = await (await caches.open(id)).keys();
    return requests.map(r => r.url);
  });
  assert.equal(before.filter(url => /\.mp3/.test(url)).length, 20);
  assert.equal(before.filter(url => /\.glb/.test(url)).length, 4);
  assert.equal(before.filter(url => /\.wasm/.test(url)).length, 1);
  assert.equal(
    before.filter(url => /github\.com|twitch\.tv|twitch\.html|#route=|\.mp4|\.webm/.test(url)).length,
    0,
  );
  console.log('Stored', before.length, 'game resources on request. Disconnecting network.');
  await shot(page, 'offline-ready');
  await context.setOffline(true);
  const song = before.find(url => /\.mp3/.test(url));
  assert.deepEqual(
    await page.evaluate(async url => {
      const res = await fetch(url, { headers: { Range: 'bytes=100-123' } });
      return [res.status, (await res.arrayBuffer()).byteLength];
    }, song),
    [206, 24],
  );
  // Clear the regular browser HTTP cache. The offline copy must stand alone.
  if (browser.browserType().name() === 'chromium') {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.clearBrowserCache');
    await cdp.detach();
  }
  await launch(page, address + '?mode=yard&controls=gamepad&q=1', 'settings');
  await page.locator('.pad-layout').waitFor();
  await click('pad-test');
  await shot(page, 'offline-controller');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  if (await page.locator('#overlay[data-screen=pause]').count()) await click('back');
  await page.locator('#overlay[data-screen=play]').waitFor({ state: 'attached' });
  await page.keyboard.down('w');
  await page.waitForFunction(() => document.querySelector('#timer')?.innerText !== '00:00.00');
  await page.keyboard.down('Space');
  await page.waitForFunction(() => Number(document.querySelector('#metres')?.textContent) > 0);
  await page.keyboard.up('Space');
  await page.keyboard.up('w');
  await shot(page, 'offline-yard');
  await page.keyboard.press('Escape');
  await click('settings');
  if (!(await page.locator('#offline').count())) await click('tab/Gameplay');
  await page.waitForFunction(
    () => document.querySelector('#offline button')?.textContent === 'Remove offline copy',
  );
  await context.setOffline(false);
  const save = await page.evaluate(() => localStorage.getItem('uprift.player.v1'));
  await click('offline');
  await page.waitForFunction(() => document.querySelector('#offline p')?.textContent.includes('removed'));
  assert.equal(await page.evaluate(() => localStorage.getItem('uprift.player.v1')), save);
  assert.ok(
    !(await page.evaluate(async () => (await caches.keys()).some(key => key.startsWith('uprift-offline-')))),
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(
    missing.filter(url => !url.includes('worker.js')),
    [],
  );
  console.log(
    'Offline cold launch, pad tester, jump, audio range request and removal without losing progress passed.',
  );
});
