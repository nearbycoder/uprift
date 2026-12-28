import assert from 'node:assert/strict';
import { browse, log, launch, shot, sheet } from './browser.mjs';
await browse(async (browser, url) => {
  const sheetNames = [];
  const page = await browser.newPage({ viewport: { width: 1380, height: 820 }, acceptDownloads: true });
  const errors = log(page);
  const snap = async name => {
    sheetNames.push(name);
    await shot(page, name);
  };
  const press = async key => page.keyboard.press(key);
  const click = async name =>
    page
      .locator('[data-act="' + name + '"]:visible')
      .first()
      .click();
  const screen = async name => page.locator('[data-screen="' + name + '"]').waitFor({ state: 'attached' });
  const back = async name => {
    await press('Escape');
    await screen(name);
  };
  await launch(
    page,
    url + 'play/?studio&q=' + (process.env.Q ?? '1') + (process.env.GL ? '&gl' : ''),
    'play',
  );
  await snap('begin');
  await page.keyboard.down('w');
  await page.waitForFunction(() => lab.sim.runner.path > 2.1);
  await page.keyboard.up('w');
  await press('Escape');
  await screen('pause');
  await snap('pause');
  await click('settings');
  await snap('settings');
  await click('tab/Controls');
  await click('bind/jump');
  await press('j');
  assert.equal(await page.evaluate(() => lab.input.mapping.jump), 'KeyJ');
  await click('bindings-reset');
  await back('pause');
  await click('closet');
  await click('next');
  await click('wear/8');
  await snap('kit');
  await click('rotate');
  await back('pause');
  await click('moves');
  await click('guide/Vertical');
  await snap('moves');
  await click('demo');
  await page.waitForTimeout(1650);
  await snap('demo');
  await click('playback');
  await click('free-camera');
  await click('rewind');
  await back('moves');
  await press('Escape');
  await screen('pause');
  await click('replay');
  await snap('replay');
  await back('pause');
  await click('photo');
  const ap = page.locator('[data-lens=aperture]');
  if (await ap.count())
    await ap.evaluate(e => {
      e.value = '1.75';
      e.dispatchEvent(new Event('input', { bubbles: true }));
    });
  await snap('photo');
  const [photo] = await Promise.all([page.waitForEvent('download'), click('snap')]);
  await photo.saveAs('build/checks/export.png');
  await back('pause');
  await click('log');
  await click('log/Patches');
  await snap('log');
  await back('pause');
  await click('stream');
  await snap('stream');
  await back('pause');
  await click('modes');
  await click('mode/iron');
  await snap('choose');
  await click('mode/creator');
  await click('start');
  await snap('editor');
  await click('ed/blank');
  await click('ed/jump');
  assert.match(await page.locator('.studio').innerText(), /landing confirmed/i);
  await click('ed/generate');
  await click('ed/add');
  await click('ed/undo');
  await click('ed/test');
  await snap('custom');
  await press('Escape');
  await click('modes');
  await click('mode/yard');
  await click('start');
  await page.evaluate(async () => {
    const { app } = lab;
    const { yardLine } = await import('/game/movement/yard-line.ts');
    const go = yardLine(lab.sim);
    for (let k = 0; k < 3000 && !app.run.done; k++) app.run.step(go());
  });
  await screen('finish');
  await snap('clear');
  const [ghost] = await Promise.all([page.waitForEvent('download'), click('ghost-save')]);
  await ghost.saveAs('build/checks/sample.ghost');
  await click('modes');
  await click('mode/ghost');
  const [file] = await Promise.all([page.waitForEvent('filechooser'), click('ghost-upload')]);
  await file.setFiles('build/checks/sample.ghost');
  await page.waitForFunction(() => lab.app.pending.mode === 'ghost' && !!lab.app.lastGhost);
  await click('start');
  await page.keyboard.down('w');
  await page.waitForTimeout(1200);
  await page.keyboard.up('w');
  await snap('ghost');
  await press('Escape');
  await click('lab');
  await click('debug');
  await click('back');
  await click('back');
  await snap('debug');
  await sheet(sheetNames, 'ui', 476, 3);
  console.log(await page.evaluate(() => [lab.app.screen, lab.view.backend, lab.app.instruments.fps]));
  assert.deepEqual(errors, []);
});
