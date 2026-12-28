import assert from 'node:assert/strict';
import { browse, launch, log, shot } from './browser.mjs';
await browse(async (browser, root) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 806 } });
  const errors = log(page);
  const click = name => page.locator('[data-act="ed/' + name + '"]').click();
  const field = name => page.locator('[data-ed="' + name + '"]');
  const count = () => field('pick').locator('option').count();
  await launch(page, root + 'play/?mode=creator&studio&q=1', 'editor');
  await click('blank');
  await click('kit');
  const tiles = page.locator('.kit-list img');
  assert.equal(await tiles.count(), 12);
  await tiles.evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())));
  await page.locator('.kit-list').scrollIntoViewIfNeeded();
  await shot(page, 'editor-palette');
  await field('heading').selectOption('1');
  for (let i = 0; i < 12; i++) {
    await click('piece-' + i);
    assert.equal(await count(), 4);
    assert.ok(Number(await field('x').inputValue()) > 0);
    await click('undo');
    assert.equal(await count(), 3);
    await field('pick').selectOption('0');
  }
  await click('kit');
  await click('verify');
  await page.waitForFunction(() =>
    document.querySelector('.test-status').textContent.startsWith('Goal reached'),
  );
  await shot(page, 'editor-solved');
  await field('pick').selectOption('2');
  await field('x').fill('80');
  await page.keyboard.press('Tab');
  await click('verify');
  await page.waitForFunction(() => document.querySelector('.test-status').textContent.includes('missed #3'));
  await shot(page, 'editor-unreachable');
  await click('undo');
  await click('verify');
  await click('verify');
  assert.match(await page.locator('[data-act="ed/verify"]').innerText(), /test route/i);
  await page.setViewportSize({ width: 375, height: 812 });
  await click('kit');
  await page.locator('.kit-list').scrollIntoViewIfNeeded();
  await shot(page, 'editor-mobile');
  assert.ok(await page.locator('.studio').evaluate(p => p.scrollWidth <= p.clientWidth + 1));
  assert.deepEqual(errors, []);
  console.log('12 3D pieces, undo, flight path, failed line, pilot cancellation and phone width passed.');
});
