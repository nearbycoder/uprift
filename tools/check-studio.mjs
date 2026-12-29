import assert from 'node:assert/strict';
import { browse, launch, log, shot } from './browser.mjs';
await browse(async (browser, root) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 806 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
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
  await field('title').fill('Horizon test');
  await page.keyboard.press('Tab');
  await click('keep');
  assert.match(await field('title').inputValue(), /Horizon test · copy/);
  await click('drafts');
  const rows = page.locator('.draft-row');
  assert.equal(await rows.count(), 2);
  await page.locator('.studio').evaluate(e => (e.scrollTop = 0));
  await shot(page, 'studio-library');
  await rows
    .filter({ hasText: 'copy' })
    .getByRole('button', { name: /Delete/ })
    .click();
  await click('cancel-remove');
  assert.equal(await rows.count(), 2);
  await rows
    .filter({ hasText: 'copy' })
    .getByRole('button', { name: /Delete/ })
    .click();
  await click('confirm-remove');
  assert.equal(await rows.count(), 1);
  await rows.first().locator('button').first().click();
  assert.equal(await field('title').inputValue(), 'Horizon test');
  const other = await page.context().newPage();
  log(other, errors);
  await launch(other, root + 'play/?mode=creator&studio&q=0', 'editor');
  assert.equal(await other.inputValue('[data-ed=title]'), 'Horizon test');
  await other.fill('[data-ed=title]', 'Other window');
  await other.keyboard.press('Tab');
  await other.close();
  await field('title').fill('This window');
  await page.keyboard.press('Tab');
  await click('drafts');
  assert.equal(await rows.count(), 2);
  assert.match(await rows.allTextContents().then(a => a.join(' ')), /Other window/);
  await launch(page, root + 'play/?challenge=turntable&q=0', 'play');
  await page.keyboard.press('Escape');
  await page.locator('[data-act=edit]').click();
  assert.equal(await field('title').inputValue(), 'Last Train East');
  await click('drafts');
  assert.equal(await rows.count(), 2);
  await field('title').fill('New track');
  await page.keyboard.press('Tab');
  assert.equal(await rows.count(), 3);
  await launch(page, root + 'play/?mode=creator&q=0', 'editor');
  assert.equal(await field('title').inputValue(), 'New track');
  await click('drafts');
  assert.equal(await rows.count(), 3);
  assert.deepEqual(errors, []);
  console.log(
    'Local copies, deletion, two-tab conflict, shared route preview and recoverable drafts passed.',
  );
  console.log('12 3D pieces, undo, flight path, failed line, pilot cancellation and phone width passed.');
});
