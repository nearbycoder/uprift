import assert from 'node:assert/strict';
import { browse, launch, log, shot, sheet } from './browser.mjs';
await browse(async (browser, url) => {
  const errors = [],
    list = [];
  for (const [width, height] of [
    [1460, 890],
    [390, 820],
    [844, 390],
  ]) {
    const phone = width < 600;
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 1000,
      hasTouch: width < 1000,
    });
    log(page, errors);
    const act = k =>
      page
        .locator('[data-act="' + k + '"]:visible')
        .first()
        .click();
    const snap = async label => {
      const file = 'kit' + width + '-' + label;
      await page.waitForTimeout(500);
      await shot(page, file);
      if (!phone && width > 1000) list.push(file);
    };
    await launch(
      page,
      url + 'play/?studio&new&q=' + (width > 1000 ? 2 : 0) + (process.env.GL ? '&gl' : ''),
      'play',
    );
    await page.keyboard.press('Escape');
    await act('closet');
    await snap('full');
    const choose = slot => page.locator('select[data-slot]').selectOption(slot);
    const before = await page.evaluate(() => ({ ...lab.sim.runner }));
    const viewport = await page.locator('.wardrobe').boundingBox();
    assert.ok(viewport);
    await choose('specs');
    await act('wear/1');
    await snap('specs');
    const x = phone ? 205 : Math.round(0.7 * width),
      y = phone ? 175 : Math.round(0.4 * height);
    const yaw = await page.evaluate(() => lab.app.portrait.target[2]);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 96, y + 30, { steps: 7 });
    await page.mouse.up();
    assert.ok(Math.abs((await page.evaluate(() => lab.app.portrait.target[2])) - yaw) > 0.35);
    await act('fit');
    await act('next');
    await act('rotate');
    await snap('sol');
    if (width > 1000) {
      await act('next');
      await act('next');
      await choose('kit');
      await snap('paint');
      await choose('cut');
      await act('wear/0');
      await choose('shoes');
      await snap('trainers');
      await choose('gait');
      await snap('gait');
      await choose('pose');
      await snap('victory');
      await act('fit');
      await act('prev');
      await choose('shell');
      await act('wear/6');
      await choose('bag');
      await act('wear/4');
      await snap('bag');
    }
    await act('back');
    assert.equal(await page.evaluate(() => lab.app.screen), 'pause');
    const after = await page.evaluate(() => ({ ...lab.sim.runner }));
    assert.deepEqual(after, before);
    await page.keyboard.press('Escape');
    await page.keyboard.down('w');
    await page.waitForFunction(() => lab.sim.runner.path > 1);
    await page.keyboard.up('w');
    await snap('resume');
    await page.close();
  }
  await sheet(list, 'check-kit', 511, 3);
  assert.deepEqual(errors, []);
  console.log('Kit controls, touch layouts, camera orbit and resume checked.');
});
