import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GamepadState,
  StickCalibration,
  inputDefaults,
  padLayout,
  radial,
  swapPad,
  validPad,
} from '../engine/input/pad.ts';
import { decodeProfile, blank } from '../game/progression/profile.ts';
import { PhysicsClock, STEP } from '../engine/runtime.ts';
import { defaultKeys, Input, type Binding } from '../engine/input/controls.ts';
import { STATE, MOVE } from '../engine/abi.ts';
import { floor, lab, forward, sprint, run } from './harness.ts';

function xbox() {
  const axes = [0, 0, 0, 0];
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false }));
  const pad = { index: 0, connected: true, axes, buttons } as unknown as Gamepad;
  return { pad, axes, buttons };
}
test('circular dead zone preserves direction including diagonals and has no centre creep', () => {
  const out = { x: 0, y: 0 };
  for (let k = 0; k < 360; k++) {
    const x = Math.sin(k),
      y = Math.cos(k);
    assert.equal(radial(out, x * 0.147, y * 0.147, 0.15), 0);
    const p = radial(out, x * 0.69, y * 0.69, 0.15);
    assert.ok(p > 0.6 && p < 0.7);
    assert.ok(Math.abs(out.x * y - out.y * x) < 1e-12);
    assert.ok(radial(out, x * 0.69, y * 0.69, 0.15, true) < p);
    assert.equal(radial(out, x * 0.99, y * 0.99, 0.15, true), 1);
    assert.ok(Math.abs(out.x * x + out.y * y - 1) < 1e-12);
  }
  radial(out, NaN, 1, 0.15);
  assert.deepEqual(out, { x: 0, y: 0 });
});
test('trigger hysteresis and held-button suppression across a menu boundary', () => {
  const pad = new GamepadState(),
    { pad: device, buttons, axes } = xbox(),
    settings = inputDefaults();
  assert.ok(!pad.read(settings, device));
  axes[0] = 0.07;
  assert.ok(!pad.read(settings, device));
  axes[0] = 0.73;
  assert.ok(pad.read(settings, device));
  buttons[7].value = 0.34;
  assert.ok(pad.read(settings, device));
  assert.ok(pad.taps.has(7));
  buttons[7].value = 0.21;
  assert.ok(!pad.read(settings, device));
  assert.ok(pad.down.has(7));
  buttons[0].pressed = true;
  pad.read(settings, device);
  pad.waitForRelease();
  assert.equal(pad.taps.size, 0);
  assert.deepEqual([...pad.muted].sort(), [0, 7]);
  buttons[0].pressed = false;
  buttons[7].value = 0.03;
  pad.read(settings, device);
  assert.equal(pad.muted.size, 0);
  assert.equal(pad.release.size, 2);
  buttons[0].pressed = true;
  pad.read(settings, device);
  assert.ok(pad.taps.has(0));
  pad.read(settings, device);
  assert.ok(!pad.taps.has(0));
});
test('calibration leaves deliberate travel, disconnects and interrupted measurements alone', () => {
  const calibration = new StickCalibration();
  const { pad, axes } = xbox();
  axes.splice(0, 4, 0.07, 0.03, -0.02, 0.01);
  calibration.start(pad, 100);
  let result;
  for (let i = 0; i <= 1600; i += 40) result = calibration.sample(pad, 100 + i) ?? result;
  assert.deepEqual(result, [0.115, 0.06]);
  assert.equal(calibration.running, false);
  calibration.start(pad, 2000);
  assert.equal(calibration.sample(pad, 2450), undefined);
  axes[0] = -0.26;
  assert.equal(calibration.sample(pad, 2470), 'moving');
  assert.equal(calibration.sample(pad, 3800), undefined);
  calibration.start(pad, 4000);
  assert.equal(calibration.sample(undefined, 4500), 'cancelled');
  calibration.start(pad, 5000);
  assert.equal(calibration.sample(pad, 8200), 'cancelled');
  calibration.start(pad, 9000);
  assert.equal(calibration.sample(pad, 10550), 'cancelled');
});
test('two active controllers transfer on new input without replaying held buttons', t => {
  const one = xbox(),
    two = xbox();
  const pads: (Gamepad | null)[] = [one.pad, { ...two.pad, index: 1 } as Gamepad];
  const old = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
  t.after(() => {
    if (old) Object.defineProperty(navigator, 'getGamepads', old);
    else Reflect.deleteProperty(navigator, 'getGamepads');
  });
  const state = new GamepadState(),
    settings = inputDefaults();
  one.buttons[0].pressed = true;
  assert.ok(state.read(settings));
  assert.equal(state.active?.index, 0);
  assert.deepEqual([...state.taps], [0]);
  two.buttons[7].value = 0.55;
  state.read(settings);
  assert.equal(state.active?.index, 1);
  assert.deepEqual([...state.taps], [7]);
  for (let i = 0; i < 15; i++) {
    assert.equal(state.read(settings), false);
    assert.equal(state.active?.index, 1);
    assert.equal(state.taps.size, 0);
  }
  one.axes[0] = 0.92;
  state.read(settings);
  assert.equal(state.active?.index, 0);
  assert.equal(state.taps.size, 0);
  assert.ok(state.muted.has(0));
  pads[0] = null;
  state.read(settings);
  assert.equal(state.lost, true);
  assert.equal(state.active?.index, 1);
  assert.ok(state.muted.has(7));
  state.read(settings);
  assert.equal(state.lost, false);
});
test('controller remaps are bijective and a corrupt layout cannot remove Pause', () => {
  const p = blank(),
    map = p.settings.padMap;
  assert.equal(swapPad(map, 'jump', 9), false);
  assert.equal(swapPad(map, 'jump', 2), true);
  assert.equal(map.grip, 0);
  assert.equal(map.jump, 2);
  assert.ok(validPad(map) && validPad(padLayout(true)));
  assert.deepEqual(decodeProfile(JSON.stringify(p)).settings.padMap, map);
  map.grip = 2;
  p.settings.stickDeadzone = 1;
  const saved = decodeProfile(JSON.stringify(p));
  assert.deepEqual(saved.settings.padMap, padLayout());
  assert.equal(saved.settings.stickDeadzone, 0.36);
});

test('short taps buffered on the descending arc launch on the next available tick', async () => {
  const sim = await lab();
  sim.spawn({ x: 0, y: 1.05, z: 0 }, { vy: -4.1 });
  const log = run(sim, 27, n => ({ ...sprint, jump: +(n === 4), held: +(n >= 4) }));
  assert.ok(log.includes(MOVE.RUNNING_LAND) || log.includes(MOVE.SOFT_LAND));
  assert.ok(sim.runner.vy > 0 && sim.runner.mode === STATE.AIR);
});
test('keyboard events, polled pads and touch actions give the same chain from 30 to 240 Hz', async t => {
  // A real Input instance hooked up to event targets, with the same browser
  // adapter as gameplay. The browser suite additionally drives touchscreen
  // pointer capture and multi-touch slide chords through the actual DOM.
  const scope = new EventTarget(),
    device = xbox(),
    host = globalThis as unknown as Record<string, unknown>;
  const binding = {
    window: scope,
    document: { hidden: false },
    matchMedia: () => ({ matches: false }),
    HTMLInputElement: class {},
    HTMLSelectElement: class {},
    HTMLTextAreaElement: class {},
  };
  const old = Object.getOwnPropertyDescriptor(globalThis.navigator, 'getGamepads');
  Object.defineProperty(globalThis.navigator, 'getGamepads', {
    configurable: true,
    value: () => [device.pad],
  });
  Object.assign(host, binding);
  t.after(() => {
    for (const key of Object.keys(binding)) delete host[key];
    if (old) Object.defineProperty(globalThis.navigator, 'getGamepads', old);
    else Reflect.deleteProperty(globalThis.navigator, 'getGamepads');
  });
  const jumps = new Map<number, Binding[]>([
    [0, ['up', 'sprint']],
    [3, ['up', 'sprint', 'duck']],
    [5, ['up', 'sprint', 'jump']],
    [6, ['up', 'sprint', 'jump', 'trick']],
    [7, ['up', 'sprint', 'jump']],
    [9, ['up', 'walk']],
    [11, []],
  ]);
  let baseline: object | undefined;
  for (const hz of [30, 48, 60, 90, 120, 144, 180, 240]) {
    for (const source of ['keyboard', 'gamepad', 'touch'] as const) {
      const sim = await lab([floor]);
      const clock = new PhysicsClock(),
        events: number[] = [];
      const input = new Input(new EventTarget() as HTMLCanvasElement, { ...defaultKeys }, () => {});
      input.enabled = true;
      const keys = new Set<Binding>();
      for (let frame = 0; frame < hz * 2.5; frame++) {
        const controls = jumps.get((frame * 6) / hz);
        if (controls) {
          const next = new Set(controls);
          for (const k of new Set([...keys, ...controls])) {
            if (keys.has(k) === next.has(k)) continue;
            const down = next.has(k);
            if (source === 'keyboard') {
              scope.dispatchEvent(
                Object.assign(new Event(down ? 'keydown' : 'keyup'), { code: defaultKeys[k] }),
              );
            } else if (source === 'touch') {
              input.use('touch');
              if (k === 'up') radial(input.joystick, 0, -Number(down), 0.085);
              else input.setTouch(k, down);
            } else {
              if (k === 'up') device.axes[1] = -Number(down);
              else {
                const code = input.options.padMap[k as keyof typeof input.options.padMap];
                device.buttons[code].pressed = down;
              }
            }
            if (down) keys.add(k);
            else keys.delete(k);
          }
        }
        input.poll(1 / hz);
        clock.advance(1 / hz, () => {
          const { serial } = sim.runner;
          const r = sim.tick(input.sample(0));
          if (serial !== r.serial) events.push(r.event);
        });
        input.resetLook();
      }
      input.dispose();
      assert.equal(input.device, source);
      assert.ok(
        events.includes(MOVE.SLIDE) && events.includes(MOVE.SLIDE_JUMP) && events.includes(MOVE.FRONT_FLIP),
      );
      assert.ok(Math.abs(sim.runner.time - STEP * 301) < 1e-7);
      const now = { events, runner: { ...sim.runner } };
      if (baseline) assert.deepEqual(now, baseline, source + ' at ' + hz + ' Hz');
      else baseline = now;
    }
  }
});
