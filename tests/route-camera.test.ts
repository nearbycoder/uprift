import test from 'node:test';
import assert from 'node:assert/strict';
import { KIND, STATE } from '../engine/abi.ts';
import { Run } from '../game/session.ts';
import { rules } from '../game/modes/catalog.ts';
import { nextRoof, RouteCamera } from '../game/movement/route-camera.ts';
import { blank, decodeProfile } from '../game/progression/profile.ts';
import { lab, forward } from './harness.ts';

test('Align keeps the next roof during takeoff and forgets the old launch after a reset', async () => {
  const s = await lab(),
    run = new Run(s, blank(), rules({ mode: 'yard' }));
  const roof = s.byId.get(3)!;
  s.spawn(roof);
  run.step(forward);
  assert.equal(s.runner.ground, 3);
  assert.equal(nextRoof(run)?.id, 4);
  run.step({ ...forward, jump: 1, held: 1 });
  const camera = new RouteCamera();
  camera.align(run, 1.2);
  let yaw = 1.2;
  for (let j = 0; j < 35; j++) {
    assert.equal(s.runner.mode, STATE.AIR);
    assert.equal(nextRoof(run)?.id, 4);
    yaw = camera.frame(run, yaw, 1 / 120, false);
    run.step({ ...forward, held: 1 });
  }
  assert.ok(Math.abs(yaw) < 1e-6);
  run.returnToMark();
  assert.equal(run.takeoffSupport, 1);
  assert.equal(nextRoof(run)?.id, 3);
});

test('Align in freefall chooses a reachable lower landing on the flight path', async () => {
  const s = await lab(),
    run = new Run(s, blank(), rules({ mode: 'yard' }));
  s.replace([
    { id: 1, kind: KIND.SAVE, x: 3, y: 27, z: 0, w: 6, d: 4, h: 1 },
    { id: 2, kind: KIND.DECK, x: 0, y: 7, z: 0, w: 2, d: 2, h: 1 },
    { id: 3, kind: KIND.DECK, x: 7, y: 7, z: 0, w: 3, d: 2, h: 1, yaw: 0.57 },
    { id: 4, kind: KIND.FAN, x: 0, y: 22, z: 0, w: 4, d: 4, h: 1 },
    { id: 5, kind: KIND.BAR, x: 1, y: 21, z: 0, w: 4, d: 1, h: 1 },
  ]);
  s.spawn({ x: 0, y: 23, z: 0 }, { mode: STATE.AIR, vx: 9, vy: -13 });
  assert.equal(nextRoof(run)?.id, 3);
  s.runner.vx = 0;
  assert.equal(nextRoof(run)?.id, 2);
  s.runner.z = 30;
  assert.equal(nextRoof(run), undefined);
});

test('route turns are opt-in, respect manual runs and yield to look or takeoff immediately', async () => {
  const s = await lab(),
    p = blank();
  assert.equal(p.settings.followTurns, false);
  p.settings.followTurns = true;
  assert.equal(decodeProfile(JSON.stringify(p)).settings.followTurns, true);
  const camera = new RouteCamera();
  for (const fps of [30, 60, 120, 240]) {
    for (const assist of [true, false]) {
      const run = new Run(s, p, rules({ mode: 'yard', assist }));
      camera.reset();
      camera.frame(run, 0, 1 / fps, false);
      s.runner.ground = 6;
      let yaw = 0;
      for (let j = 0; j < fps; j++) {
        const next = camera.frame(run, yaw, 1 / fps, false);
        assert.ok(next >= yaw && next - yaw < 5.3 / fps);
        yaw = next;
      }
      assert.ok(Math.abs(yaw - (assist ? Math.PI / 2 : 0)) < 1e-6);
    }
  }
  const run = new Run(s, p, rules({ mode: 'yard' }));
  for (const manual of [false, true]) {
    camera.reset();
    s.runner.ground = 1;
    camera.frame(run, 0, 0.01, false);
    s.runner.ground = 6;
    const mid = camera.frame(run, 0, 0.08, false);
    assert.ok(mid > 0);
    if (!manual) s.runner.ground = 0;
    const correction = manual ? -0.4 : mid;
    assert.equal(camera.frame(run, correction, 0.08, manual), correction);
    assert.equal(camera.frame(run, correction, 0.08, false), correction);
  }
});
