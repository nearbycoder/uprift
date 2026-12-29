// Verify the actual DOM and all three ways of taking control from a lesson.
// No development hooks are needed, so this also runs against Pages.
import assert from 'node:assert/strict';
import { browse, launch, log, shot } from './browser.mjs';
import { touchDriver } from './touch-driver.mjs';
import { lab } from '../tests/harness.ts';
import { demonstration } from '../game/movement/lessons.ts';
// Re-record the expected cue sheet with the same release WASM. Changes to
// a jump or platform can shift every later chapter in a demonstration.
const sim = await lab();
const sheets = new Map();
await browse(async (browser, url) => {
  const errors = [];
  const path =
    url +
    'play/?new&demo=archive&q=' +
    (process.env.Q ?? (process.env.SW ? 0 : 1)) +
    (process.env.GL ? '&gl' : '');
  const page = await browser.newPage({
    viewport: process.env.SW ? { width: 740, height: 446 } : { width: 1300, height: 800 },
    reducedMotion: 'reduce',
  });
  log(page, errors);
  await page.addInitScript(() => {
    const pad = {
      index: 0,
      id: 'Xbox',
      mapping: 'standard',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })),
    };
    window.pad = pad;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
  });
  const click = k =>
    page
      .locator('[data-act="' + k + '"]:visible')
      .first()
      .click();
  const press = k => page.keyboard.press(k);
  const ready = () =>
    page.waitForFunction(
      () => document.querySelector('[data-practice-status]')?.textContent === 'Move when ready',
    );
  const playing = () =>
    page.waitForFunction(() => document.querySelector('[data-practice-status]')?.textContent.includes(' m'));
  const level = async (id, pressed = true) =>
    page.evaluate(
      async ([id, on]) => {
        window.pad.buttons[id] = { value: +on, pressed: on, touched: on };
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
      },
      [id, pressed],
    );
  const tap = async id => {
    await level(id);
    await level(id, false);
  };
  const scrub = async at =>
    page.locator('[data-scrub]').evaluate((e, time) => {
      e.value = '' + time;
      e.dispatchEvent(new Event('input', { bubbles: true }));
    }, at);
  const cue = async (lesson, title, fraction) => {
    if (!sheets.has(lesson)) sheets.set(lesson, demonstration(sim, lesson).chapters);
    const sheet = sheets.get(lesson);
    const index = sheet.findIndex(c => c.title === title);
    assert.ok(index >= 0 && index + 1 < sheet.length, lesson + ' / ' + title);
    const start = sheet[index].at;
    await scrub(start + fraction * (sheet[index + 1].at - start));
    await page.waitForFunction(
      name => document.querySelector('[data-lesson-title]')?.textContent.endsWith(' · ' + name),
      title,
    );
  };
  const check = async p => {
    const bad = await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          '.transport,.transport button,.lesson-tape,.practice-bar,.practice-bar button',
        ),
      ]
        .filter(node => {
          const b = node.getBoundingClientRect();
          return (
            b.left < -0.5 ||
            b.right > innerWidth + 0.5 ||
            b.top < -0.5 ||
            b.bottom > innerHeight + 0.5 ||
            node.scrollWidth > node.clientWidth + 2
          );
        })
        .map(n => [n.className, n.textContent.slice(0, 50), n.scrollWidth, n.clientWidth]),
    );
    assert.deepEqual(bad, []);
  };
  await launch(page, path, 'replay');
  await click('playback');
  await cue('archive', 'Updraft', 0.18);
  await shot(page, 'lesson-archive');
  await click('chapter-next');
  await page.waitForFunction(() =>
    document.querySelector('[data-lesson-title]')?.textContent.includes('Swing'),
  );
  await click('chapter-prev');
  await page.waitForFunction(() =>
    document.querySelector('[data-lesson-title]')?.textContent.includes('Updraft'),
  );
  const before = +(await page.locator('[data-scrub]').inputValue());
  await click('try-here');
  await ready();
  await press('Space');
  await playing();
  await page.waitForTimeout(240);
  await shot(page, 'lesson-jump');
  await press('r');
  await ready();
  await press('Escape');
  assert.ok(Math.abs(+(await page.locator('[data-scrub]').inputValue()) - before) < 0.01);
  console.log('Keyboard jump, reset and return to the selected frame passed.');
  await page.setViewportSize({ width: 683, height: 436 });
  await check(page);
  // Switch device without selecting any navigation option.
  await page.evaluate(() => (window.pad.axes[2] = 0.5));
  await page.waitForFunction(() => document.body.dataset.device === 'gamepad');
  await page.evaluate(() => (window.pad.axes[2] = 0));
  await page.waitForSelector('[data-act=chapter-next] .xbox');
  await tap(5);
  await page.waitForFunction(() =>
    document.querySelector('[data-lesson-title]')?.textContent.includes('Swing'),
  );
  await tap(4);
  await page.waitForFunction(() =>
    document.querySelector('[data-lesson-title]')?.textContent.includes('Updraft'),
  );
  await cue('archive', 'Swing', 0.28);
  await shot(page, 'lesson-683');
  await page.waitForFunction(() => !!document.querySelector('[data-lesson-keys] .xbox'));
  if (!(await page.locator('[data-act=try-here]:focus').count()))
    await page.locator('[data-act=try-here]').focus();
  await tap(0);
  await ready();
  await level(0);
  await playing();
  await level(0, false);
  await shot(page, 'lesson-pad-try');
  await tap(12);
  await ready();
  await tap(15);
  await page.locator('[data-scrub]').waitFor();
  await press('Escape');
  await page.waitForSelector('#overlay[data-screen=play]', { state: 'attached' });
  await page.waitForFunction(() => document.querySelector('#metres')?.innerText === '0');
  await page.keyboard.down('w');
  await page.waitForFunction(() => document.querySelector('#speed')?.textContent !== '0.0');
  await page.waitForFunction(() => document.querySelector('#digits')?.textContent >= '00:00.30');
  await page.keyboard.up('w');
  await press('l');
  await page.locator('[data-scrub]').waitFor();
  await scrub(0.14);
  await click('try-here');
  await ready();
  await press('Space');
  await playing();
  await click('leave-practice');
  await press('Escape');
  await page.waitForSelector('#overlay[data-screen=play]', { state: 'attached' });
  await press('Tab');
  await click('demo/lift');
  await page.locator('.transport').waitFor();
  await click('playback');
  await cue('lift', 'Lift', 0.36);
  await shot(page, 'lesson-lift');
  await click('back');
  await page.locator('#overlay[data-screen=moves]').waitFor();
  await click('demo/signal-1');
  await page.locator('.transport').waitFor();
  await click('playback');
  await cue('signal-1', 'Signal roof', 0.5);
  await shot(page, 'lesson-signal-climb');
  await click('try-here');
  await ready();
  await level(2);
  await playing();
  await level(2, false);
  await tap(12);
  await ready();
  await tap(15);
  await page.locator('[data-scrub]').waitFor();
  await tap(1);
  await page.waitForSelector('#overlay[data-screen=moves]');
  await page.waitForFunction(() => document.activeElement?.dataset.act === 'demo/signal-1');
  await press('Escape');
  await page.waitForSelector('#overlay[data-screen=play]', { state: 'attached' });
  await press('Escape');
  await click('log');
  await click('log/Districts');
  assert.equal(await page.locator('.signal-link').count(), 10);
  await shot(page, 'signal-journal');
  await click('demo/signal-10');
  await click('playback');
  await cue('signal-10', 'Signal roof', 0.84);
  await check(page);
  await shot(page, 'lesson-signal-fleet');
  await click('back');
  await page.waitForSelector('#overlay[data-screen=log]');
  await page.waitForFunction(() => document.activeElement?.dataset.act === 'demo/signal-10');
  assert.ok(await page.locator('.dialog').evaluate(e => e.scrollTop > 0));
  console.log(
    'Signal roof takeover, gamepad retry, district journal and return to the selected entry passed.',
  );
  await page.close();
  console.log('Archive, crane, instant replay, keyboard and Xbox takeovers, retry and return passed.');
  if ((process.env.BROWSER || 'chromium') === 'chromium') {
    const phone = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    log(phone, errors);
    const { down, up, move, center, act } = await touchDriver(phone);
    await launch(phone, path, 'replay');
    await act('playback');
    await act('chapter-next');
    await shot(phone, 'lesson-390');
    for (const [width, height] of [
      [320, 568],
      [360, 732],
      [390, 844],
      [568, 320],
      [740, 360],
    ]) {
      await phone.setViewportSize({ width, height });
      await check(phone);
    }
    await act('try-here');
    await phone.waitForSelector('#stick', { state: 'visible' });
    await check(phone);
    const zone = await center('#stick');
    await down(1, zone);
    await move(1, { x: zone.x, y: zone.y - 47 });
    await down(2, await center('[data-touch=grip]'));
    await phone.waitForFunction(() =>
      document.querySelector('[data-practice-status]')?.textContent.includes(' m'),
    );
    await shot(phone, 'lesson-touch');
    await up(1);
    await up(2);
    await act('retry-practice');
    await phone.waitForFunction(
      () => document.querySelector('[data-practice-status]')?.textContent === 'Move when ready',
    );
    await act('leave-practice');
    await phone.locator('[data-scrub]').waitFor();
    await phone.close();
    console.log('Five mobile layouts, simultaneous touch practice and retry passed.');
  }
  assert.deepEqual(errors, []);
});
