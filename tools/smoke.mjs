import { browse, launch, log, shot } from './browser.mjs';
import assert from 'node:assert/strict';
const type = process.env.BROWSER || 'chromium';
const low = process.env.QUALITY ?? 0;
await browse(async (browser, url) => {
  const width = +(process.env.WIDTH ?? 1032),
    height = +(process.env.HEIGHT ?? 656);
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = log(page);
  const path = url + 'play/?new&mode=ascent&difficulty=Training&q=' + low + (process.env.GL ? '&gl' : '');
  const name = type + low + (process.env.GL ? 'gl' : '');
  try {
    await launch(page, path, 'play');
    await shot(page, name + 'start');
    assert.match(await page.locator('#mode').innerText(), /ascent/i);
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => document.getElementById('timer')?.innerText !== '00:00.00');
    await page.keyboard.down('Space');
    await page.waitForFunction(() => Number(document.getElementById('metres')?.innerText) >= 1);
    await page.keyboard.up('Space');
    await page.keyboard.up('KeyW');
    await page.keyboard.press('Escape');
    await page.locator('[data-screen=pause]').waitFor();
    await shot(page, name + 'pause');
    const detail = await page.evaluate(() => [
      document.getElementById('mode').innerText,
      document.querySelector('#timer').innerText,
      window.lab?.view.backend,
      localStorage.getItem('uprift.player.v1')?.length,
    ]);
    console.log(name, detail);
    await page.locator('button[data-act=back]:visible').last().click();
    await page.locator('[data-screen=play]').waitFor({ state: 'attached' });
    await page.keyboard.press('Tab');
    await page.locator('[data-screen=moves]').waitFor();
    await page.locator('button[data-act=demo]').click();
    await page.locator('#scrub-time').waitFor();
    await page.waitForFunction(
      () => !document.querySelector('#scrub-time')?.textContent?.startsWith('00:00.0'),
    );
    await page.keyboard.press('Escape');
    await page.locator('[data-screen=moves]').waitFor();
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(e);
    await page
      .locator('body')
      .innerText()
      .then(content => console.log(content.slice(0, 450)))
      .catch(() => {});
    await shot(page, name + 'fail').catch(() => {});
    throw e;
  }
});
