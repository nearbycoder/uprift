// Real DOM events and the browser's gamepad polling API over a virtual
// standard-layout controller. These probes also exercise the WebGPU build.
import assert from 'node:assert/strict';
import { browse, launch, log, shot, sheet } from './browser.mjs';
import { touchDriver } from './touch-driver.mjs';

await browse(async (browser, url) => {
  const errors = [],
    path = url + 'play/?studio&new&training&q=' + (process.env.Q ?? '1') + (process.env.GL ? '&gl' : '');
  const list = [];
  const snap = async (page, k, group = true) => {
    if (group) list.push(k);
    await shot(page, k);
  };
  const drivers = process.env.DEVICE;
  if (!drivers || drivers === 'gamepad') {
    const page = await browser.newPage({ viewport: { width: 1332, height: 850 } });
    log(page, errors);
    await page.addInitScript(() => {
      window.fakeXbox = {
        index: 0,
        id: 'Xbox Wireless Controller',
        mapping: 'standard',
        connected: true,
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
        vibrationActuator: {
          playEffect: async (key, value) => {
            window.pulses.push([key, value]);
            return 'complete';
          },
        },
      };
      window.pulses = [];
      Object.defineProperty(navigator, 'getGamepads', {
        value: () => [window.fakeXbox.connected ? window.fakeXbox : null],
      });
    });
    const wait = f => page.waitForFunction(f, undefined, { timeout: 5500 });
    const screen = async name =>
      page.locator('#overlay[data-screen="' + name + '"]').waitFor({ state: 'attached', timeout: 4500 });
    const button = async (index, value = 1) => {
      await page.evaluate(
        ([n, value]) => {
          const b = fakeXbox.buttons[n];
          b.value = value;
          b.touched = value > 0;
          b.pressed = value >= 0.5;
        },
        [index, value],
      );
      await page.evaluate(
        () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      );
    };
    const tap = async id => {
      await button(id);
      await button(id, 0);
    };
    const axis = (x, y, u = 0, v = 0) =>
      page.evaluate(
        a => {
          fakeXbox.axes = a;
        },
        [x, y, u, v],
      );
    const click = name =>
      page
        .locator('[data-act="' + name + '"]:visible')
        .first()
        .click();
    try {
      await launch(page, path, 'play');
      assert.equal(await page.evaluate(() => lab.input.device), 'keyboard');
      await axis(0.05, -0.11, 0.086, -0.098);
      await page.waitForTimeout(175);
      assert.equal(await page.evaluate(() => lab.app.run.started), false);
      await axis(0, 0, 0.55, 0);
      await wait(() => lab.view.chase.yaw > 0.04);
      await axis(0, 0);
      await tap(10);
      await wait(() => Math.abs(lab.view.chase.yaw) < 0.001);
      await snap(page, 'xbox');
      assert.equal(await page.locator('#startkeys .xbox').count(), 6);
      assert.equal(await page.locator('#touch').isVisible(), false);
      await tap(14);
      await screen('moves');
      assert.ok((await page.locator('.lesson .xbox').count()) >= 7);
      await tap(5);
      await snap(page, 'guide-pad');
      assert.equal(await page.evaluate(() => lab.app.section), 'Vertical');
      await tap(1);
      await screen('play');
      await tap(9);
      await screen('pause');
      await snap(page, 'pause-pad');
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.act), 'back');
      await tap(13);
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.act), 'modes');
      await tap(0);
      await screen('modes');
      await tap(1);
      await screen('pause');
      await tap(0);
      await screen('play');
      assert.equal(await page.evaluate(() => lab.app.run.started), false, 'no jump on resume');
      await button(7, 0.39);
      await axis(0, -1);
      await wait(() => lab.sim.runner.path > 1.1);
      await button(0);
      await wait(() => lab.sim.runner.y > 1);
      await axis(0, 0);
      await button(0, 0);
      await button(7, 0);
      await snap(page, 'jump-pad');
      await button(6, 0.68);
      await button(2);
      await wait(() => lab.input.held('walk') && lab.input.held('grip'));
      await button(2, 0);
      await button(6, 0);
      await tap(9);
      await screen('pause');
      await click('settings');
      await click('tab/Camera');
      const follow = page.locator('label:has([data-setting=followTurns])');
      await follow.click();
      await wait(() => lab.app.profile.settings.followTurns);
      await follow.click();
      await wait(() => !lab.app.profile.settings.followTurns);
      await click('tab/Controls');
      await click('controls/gamepad');
      await page.mouse.move(15, 15);
      await snap(page, 'controller-neutral', false);
      await page.evaluate(() => {
        const frame = lab.view.frame.bind(lab.view);
        window.worldPaints = 0;
        lab.view.frame = (...args) => {
          worldPaints++;
          return frame(...args);
        };
      });
      if (process.env.DOCS) {
        await page.locator('#overlay > .dialog').screenshot({
          path: 'docs/images/xbox.png',
          animations: 'disabled',
        });
      }
      assert.equal(await page.locator('.controller [data-pad]').count(), 16);
      assert.equal(
        new Set(
          await page.locator('.face-letter').evaluateAll(els => els.map(el => getComputedStyle(el).fill)),
        ).size,
        4,
        'Xbox colours stay legible',
      );
      await page.locator('[data-bind-id="0"]').hover();
      assert.equal(await page.locator('[data-pad="0"].highlight').count(), 1);
      await page.mouse.move(15, 15);
      await button(3);
      await snap(page, 'control-map');
      await button(3, 0);
      await click('pad-test');
      await axis(0.87, 0.75, -0.53, 0.71);
      await button(0);
      await button(1);
      await button(4);
      await button(7, 0.6);
      await button(14);
      await screen('settings');
      assert.equal(await page.locator('.controller .active').count(), 5);
      assert.match(await page.locator('.pad-readout').textContent(), /60%/);
      assert.notEqual(await page.locator('[data-pad="10"]').getAttribute('transform'), 'translate(0.0 0.0)');
      await snap(page, 'test-mode', false);
      assert.equal(
        await page.evaluate(() => window.worldPaints),
        0,
        'controller tester must not redraw the frozen world',
      );
      assert.deepEqual(await page.locator('.travel-meter output').allTextContents(), ['0%', '60%']);
      assert.deepEqual(await page.locator('.stick-name output').allTextContents(), ['100%', '85%']);
      for (const [width, height] of [
        [683, 436],
        [390, 844],
        [320, 685],
        [1024, 720],
      ]) {
        await page.setViewportSize({ width, height });
        await snap(page, 'monitor-' + width, false);
        const box = await page
          .locator('.controller-dialog')
          .evaluate(el => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
        assert.ok(box[0] <= 1, 'meter overflow at ' + width + ' · ' + box);
        if (width >= 660) assert.ok(box[1] <= 1, 'meter height at ' + width + ' · ' + box);
      }
      await page.setViewportSize({ width: 1332, height: 850 });
      for (const i of [0, 1, 4, 7, 14]) await button(i, 0);
      await axis(0.08, 0, 0, 0.014);
      assert.ok(
        (await page.evaluate(() => window.worldPaints)) > 0,
        'resizing must refresh the paused canvas',
      );
      await click('vibrate');
      assert.equal(await page.evaluate(() => pulses.at(-1)[0]), 'dual-rumble');
      await button(8);
      await wait(() => document.querySelector('.calibration span').textContent.includes('Measuring'));
      await button(8, 0);
      await wait(() => document.querySelector('.calibration span').textContent.includes('saved'));
      assert.deepEqual(
        await page.evaluate(() => [lab.input.options.stickDeadzone, lab.input.options.lookDeadzone]),
        [0.115, 0.06],
      );
      await axis(0, 0);
      await tap(9);
      assert.equal(await page.locator('.pad-lab.testing').count(), 0);
      await page.locator('[data-pad="3"]').click();
      assert.equal(await page.evaluate(() => lab.app.padBinding), 'trick');
      await tap(9);
      await screen('settings');
      await page.mouse.move(6, 6);
      for (const [width, height] of [
        [1366, 872],
        [1024, 720],
        [683, 436],
        [390, 844],
        [320, 685],
      ]) {
        await page.setViewportSize({ width, height });
        await snap(page, 'controller-' + width, false);
        assert.ok(
          await page.locator('.controller-dialog').evaluate(el => el.scrollWidth <= el.clientWidth + 1),
          'no horizontal overflow at ' + width,
        );
      }
      await page.setViewportSize({ width: 683, height: 436 });
      assert.ok(
        await page.locator('.controller-dialog').evaluate(el => el.scrollHeight <= el.clientHeight + 1),
        'compact layout fits the screenshot height',
      );
      await click('pad-tuning');
      await snap(page, 'controller-tuning', false);
      assert.equal(await page.locator('.response').isVisible(), true);
      assert.equal(await page.locator('.bindings').isVisible(), false);
      await click('pad-tuning');
      await click('pad-bind/jump');
      await page.locator('[data-pad="2"]').click();
      assert.deepEqual(
        await page.evaluate(() => [lab.input.options.padMap.jump, lab.input.options.padMap.grip]),
        [2, 0],
      );
      await click('pad-reset');
      await page.setViewportSize({ width: 1332, height: 850 });
      assert.equal(await page.locator('[data-pad="3"].active').count(), 0);
      await click('pad-bind/jump');
      await tap(5);
      assert.deepEqual(
        await page.evaluate(() => [lab.input.options.padMap.jump, lab.input.options.padMap.dive]),
        [5, 0],
      );
      await click('pad-reset');
      await click('bumper');
      assert.deepEqual(
        await page.evaluate(() => [lab.input.options.padMap.jump, lab.input.options.padMap.grip]),
        [4, 5],
      );
      await click('pad-reset');
      await page.keyboard.press('Escape');
      await screen('pause');
      await click('restart');
      await screen('play');
      await page.keyboard.down('w');
      await page.keyboard.down('Shift');
      await wait(() => lab.sim.runner.path > 1.17);
      await page.mouse.down({ button: 'right' });
      await wait(() => lab.sim.runner.mode === 4);
      await page.mouse.up({ button: 'right' });
      await page.keyboard.up('w');
      await page.keyboard.up('Shift');
      assert.equal(await page.evaluate(() => lab.input.device), 'keyboard');
      await snap(page, 'kb-vault');
      await page.mouse.wheel(0, 105);
      await wait(() => lab.app.profile.settings.distance > 4.85);
      await axis(0, -1);
      await wait(() => lab.input.device === 'gamepad');
      await axis(0, 0);
      await page.evaluate(() => {
        fakeXbox.connected = false;
      });
      await screen('pause');
      assert.equal(await page.evaluate(() => lab.input.device), 'keyboard');
      await click('restart');
      await page.mouse.move(310, 410);
      await page.mouse.down();
      await page.mouse.move(400, 450, { steps: 4 });
      await page.mouse.up();
      if (await page.evaluate(() => !!document.pointerLockElement)) {
        await page.mouse.down();
        await wait(() => lab.sim.runner.y > 0.76);
        await page.mouse.up();
        await page.evaluate(() => document.exitPointerLock());
        await screen('pause');
      }
      console.log(
        'Active-device prompts, radial sticks, triggers, remap, menu focus, jumps, vault and disconnection OK',
      );
    } catch (error) {
      console.log(
        await page.evaluate(() => ({
          screen: lab.app.screen,
          device: lab.input.device,
          time: lab.sim.runner.time,
          move: lab.sim.runner.action,
          altitude: lab.sim.runner.y,
          mode: lab.sim.runner.mode,
          focus: document.activeElement.dataset.act,
        })),
      );
      await shot(page, 'pad-failed');
      throw error;
    } finally {
      await page.close();
    }
  }
  if (!drivers || drivers === 'touch') {
    for (const [width, height] of [
      [390, 844],
      [844, 390],
      [360, 690],
      [740, 360],
      [1024, 768],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 1,
      });
      log(page, errors);
      const id = 'touch' + width;
      const { down, move, up, center, act } = await touchDriver(page);
      const p = () =>
        page.evaluate(() => ({
          y: lab.sim.runner.y,
          stick: { ...lab.input.joystick },
          look: lab.view.chase.yaw,
          grip: lab.input.held('grip'),
          command: lab.input.device,
          active: [...lab.input.touch],
        }));
      try {
        await launch(page, path, 'play');
        await page.locator('#stick').waitFor();
        if (process.env.VERBOSE)
          await page.evaluate(() => {
            window.events = [];
            for (const k of [
              'pointerdown',
              'pointerup',
              'lostpointercapture',
              'pointercancel',
              'pointermove',
            ]) {
              addEventListener(k, e =>
                window.events.push([
                  k,
                  e.pointerId,
                  e.target.id || e.target.nodeName,
                  e.clientX,
                  e.clientY,
                  { ...lab.input.joystick },
                  lab.input.edgeRun,
                ]),
              );
            }
          });
        const joystick = await center('#stick'),
          jump = await center('[data-touch=jump]'),
          grab = await center('[data-touch=grip]');
        assert.equal((await p()).command, 'touch');
        const targets = await page.evaluate(() =>
          Array.from(document.querySelectorAll('#stick,#touch button'), b => {
            const rect = b.getBoundingClientRect(),
              { width: w, height: h, left: x, top: y } = rect;
            return [
              b.id || b.dataset.touch,
              w,
              x,
              y,
              document.elementFromPoint(x + w / 2, y + h / 2)?.closest('#stick,[data-touch]') === b,
              x + w <= innerWidth && y + h <= innerHeight && x >= 0 && y >= 0,
            ];
          }),
        );
        assert.ok(
          targets.every(([, w, , , hit, visible]) => w >= 40 && hit && visible),
          JSON.stringify(targets),
        );
        await snap(page, id, width > 500);
        if (width === 390 || width === 844) {
          await down(1, joystick);
          await move(1, { x: joystick.x, y: joystick.y - joystick.w * 0.56 });
          await down(2, { x: 0.53 * width, y: height * 0.32 });
          await move(2, { x: 0.53 * width + 33, y: height * 0.32 - 12 });
          await page.waitForFunction(() => lab.sim.runner.path > 0.35);
          await up(2);
          assert.ok((await p()).look > 0.06);
          assert.ok(await page.evaluate(() => lab.input.edgeRun));
          await down(3, grab);
          await move(3, jump);
          await page.waitForFunction(() => lab.sim.runner.y > 0.65, undefined, { timeout: 3200 });
          const sample = await p();
          assert.ok(sample.grip && sample.active.includes('jump') && sample.stick.y < -0.85);
          await snap(page, id + '-leap', false);
          await up(3);
          await up(1);
          await page.waitForFunction(() => lab.input.touch.size === 0 && lab.input.joystick.y === 0);
          await page.locator('[data-touch=walk]').tap();
          await down(4, grab);
          await page.waitForFunction(() => lab.input.held('walk') && lab.input.held('grip'));
          await up(4);
          await page.locator('[data-touch=walk]').tap();
          await page.waitForFunction(() => lab.input.touch.size === 0);
          await act('pause');
          await act('settings');
          await act('tab/Controls');
          await page.locator('label:has([data-setting=leftHanded])').tap();
          await act('back');
          await act('back');
          await page.waitForFunction(() => document.querySelector('#touch').classList.contains('mirrored'));
          const flipped = await center('#stick');
          assert.ok(flipped.x > width * 0.5);
          await down(1, flipped);
          await move(1, { x: flipped.x - 27, y: flipped.y });
          assert.ok((await p()).stick.x < -0.25);
          await up(1);
          await snap(page, id + '-mirrored', false);
        }
        console.log(id, targets.map(k => k[1].toFixed(0)).join(' '));
      } catch (error) {
        if (process.env.VERBOSE) console.log(await page.evaluate(() => window.events));
        console.log(await p());
        await shot(page, id + '-fail');
        throw error;
      } finally {
        await page.close();
      }
    }
  }
  if (list.length) await sheet(list, 'drivers', 502, 3);
  assert.deepEqual(errors, []);
});
