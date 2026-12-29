import test from 'node:test';
import assert from 'node:assert/strict';
import { lab, run, floor, sprint, forward } from './harness.ts';
import { STATE, MOVE, KIND, MOTION } from '../engine/abi.ts';
import { PhysicsClock } from '../engine/runtime.ts';
const close = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, a + ' expected ' + b);

test('standardized launch envelope, cut jump and braking', async () => {
  const s = await lab();
  run(s, 60, sprint);
  close(s.runner.speed, 8.85);
  let top = 0,
    start = s.runner.z,
    j = 0;
  do {
    const r = s.tick({ ...sprint, jump: +(j++ === 0), held: 1 });
    top = Math.max(top, r.y);
    assert.ok(j < 125);
  } while (!s.runner.ground);
  close(top, 1.626, 0.04);
  close(start - s.runner.z, 6.86, 0.13);
  run(s, 48, {});
  close(s.runner.speed, 0);
  s.tick({ jump: 1 });
  run(s, 31, {});
  assert.ok(s.runner.y > 1 && s.runner.y < top - 0.3);
});

test('running vault to mantle to buffered long jump', async () => {
  const s = await lab([
    floor,
    { x: 0, y: 1, z: -6, w: 3, d: 0.7, h: 1 },
    { x: 0, y: 2, z: -15, w: 3, d: 4, h: 2 },
  ]);
  const moves = run(s, 300, j => ({ ...sprint, grip: +(j > 100), jump: +(j === 225), held: +(j > 225) }));
  assert.deepEqual(moves, [MOVE.SPRINT, MOVE.KONG, MOVE.RUNNING_LAND, MOVE.FAST_MANTLE, MOVE.LONG_JUMP]);
  assert.ok(s.runner.high > 3.5 && s.runner.flow > 0.3 && s.runner.best_chain >= 4);
  run(s, 650, {});
  close(s.runner.flow, 0);
});

test('airborne precision and grab plant on a beam, ordinary grab still vaults it', async () => {
  const s = await lab([{ id: 3, x: 0, y: 3, z: -1, w: 4, h: 0.6, d: 0.64, kind: KIND.BEAM }]);
  for (const assist of [0, 1]) {
    for (const walk of [0, 1]) {
      s.spawn({ x: 0, y: 2.37, z: 0 }, { vy: -0.35, vz: -6.5, speed: 6.5, mode: STATE.AIR, fz: -1 });
      const r = s.tick({ ...forward, grip: 1, walk, assist });
      assert.equal(r.cue, walk ? MOVE.MANTLE : MOVE.KONG);
      assert.equal(r.mode, walk ? STATE.MANTLE : STATE.VAULT);
      run(s, 80, { walk, assist });
      if (walk) {
        assert.equal(r.ground, 3);
        assert.equal(r.action, MOVE.BALANCE);
        close(r.z, -1, 0.05);
      } else {
        assert.equal(r.ground, 0);
        assert.ok(r.z < -2.5);
      }
    }
  }
});

test('moving beams keep both the handhold and landing fixed in deck space', async () => {
  for (const motion of [MOTION.X, MOTION.TURN, MOTION.SWAY, MOTION.ORBIT]) {
    const s = await lab([
      { id: 9, x: 4, y: 3, z: -4, w: 4, h: 0.6, d: 0.64, kind: KIND.BEAM, motion, amp: 1, period: 3 },
    ]);
    const b = s.byId.get(9)!;
    const local = (x: number, z: number) => [
      (x - b.x) * b.cos_y - (z - b.z) * b.sin_y,
      (z - b.z) * b.cos_y + (x - b.x) * b.sin_y,
    ];
    s.spawn(
      { x: b.x + 0.46, y: b.y - 0.63, z: b.z + 1 },
      { vy: -0.35, vz: -6.5, speed: 6.5, mode: STATE.AIR, fz: -1 },
    );
    const r = s.tick({ ...forward, grip: 1, walk: 1, assist: 0 });
    assert.equal(r.mode, STATE.MANTLE);
    const expected = () => [
      ...local(r.contact_x, r.contact_z),
      ...local(r.ax, r.az),
      ...local(r.bx, r.bz),
      r.fx * b.cos_y - r.fz * b.sin_y,
    ];
    const hold = expected();
    for (let j = 0; j < 100 && !r.ground; j++) {
      s.tick({ walk: 1 });
      expected().forEach((value, i) => close(value, hold[i], 1e-7));
    }
    assert.equal(r.ground, 9);
    close(local(r.x, r.z)[1], 0, 0.05);
  }
});

test('support loss has finite coyote time and falling is continuous', async () => {
  const s = await lab([{ ...floor, d: 5 }]);
  while (s.runner.ground) s.tick(sprint);
  run(s, 8, sprint);
  assert.ok(s.runner.y < 0);
  s.tick({ ...sprint, jump: 1 });
  assert.ok(s.runner.vy > 7);
  run(s, 250, {});
  assert.ok(s.runner.vy < -25);
  s.tick({ jump: 1 });
  assert.ok(s.runner.vy < -25);
});

test('slide clears a low lintel and keeps momentum on takeoff', async () => {
  const s = await lab([floor, { x: 0, z: -5, y: 2.1, h: 0.95, d: 1, w: 4 }]);
  const events = run(s, 115, j => ({
    ...sprint,
    grip: +(j > 38 && j < 74),
    duck: +(j > 58 && j < 99),
    jump: +(j === 99),
  }));
  assert.ok(events.includes(MOVE.UNDERBAR));
  assert.equal(s.runner.mode, STATE.AIR);
  assert.equal(s.runner.takeoff, MOVE.SLIDE_JUMP);
  assert.ok(s.runner.z < -6);
});

test('a fast fall cannot tunnel through a two-centimetre beam', async () => {
  const s = await lab([{ ...floor, h: 0.02, w: 0.33, kind: KIND.BEAM }]);
  s.spawn({ x: 0, y: 43, z: 0 }, { vy: -45 });
  run(s, 120, {});
  close(s.runner.y, 0);
  assert.equal(s.runner.mode, STATE.STUMBLE);
  assert.equal(s.runner.falls, 1);
  assert.ok(s.runner.lost > 42);
  s.spawn({ x: 0, y: 19, z: 0 }, { vy: -21 });
  run(s, 85, j => ({ press: +(j === 64) }));
  assert.equal(s.runner.mode, STATE.ROLL);
  assert.equal(s.runner.recoveries, 1);
});

test('falling ledge catch, shimmy, pull-up and deliberate drop', async () => {
  const s = await lab([{ x: 0, y: 3, z: -1.6, w: 4, h: 8, d: 2.2 }]);
  s.spawn({ x: 0, y: 10, z: 0 }, { vy: -17 });
  while (s.runner.mode === STATE.AIR && s.runner.y > 0) s.tick({ grip: 1 });
  assert.equal(s.runner.mode, STATE.HANG);
  assert.equal(s.runner.recoveries, 1);
  const saved = s.snapshot();
  run(s, 38, { x: 1, side: 1 });
  assert.ok(s.runner.x > 0.5);
  run(s, 105, forward);
  close(s.runner.y, 3);
  assert.ok(s.runner.ground > 0);
  s.restore(saved);
  s.tick({ press: 1 });
  run(s, 30, {});
  assert.ok(s.runner.y < 1);
});

test('wall run preserves lateral speed and a kick separates', async () => {
  const s = await lab([floor, { x: 1.5, y: 7, z: -8, w: 2, h: 7, d: 21, kind: KIND.WALL }]);
  run(s, 46, sprint);
  const moves = run(s, 40, j => ({ ...sprint, jump: +(j === 0), held: 1 }));
  assert.ok(moves.includes(MOVE.WALL_RUN));
  assert.ok(s.runner.speed > 8);
  s.tick({ ...sprint, jump: 1 });
  assert.equal(s.runner.event, MOVE.WALL_JUMP);
  assert.ok(s.runner.vx < -4 && s.runner.vy > 6);
});

test('release speed is influenced by the pendulum phase', async () => {
  const s = await lab([{ x: 0, y: 3, z: -0.75, w: 4, h: 0.13, d: 0.13, kind: KIND.BAR }]);
  s.spawn({ x: 0, y: 1.1, z: 0 }, { vz: -7, speed: 7 });
  s.tick({ ...forward, grip: 1 });
  assert.equal(s.runner.mode, STATE.SWING);
  const saved = s.snapshot();
  run(s, 20, { ...forward, grip: 1 });
  s.tick({ jump: 1 });
  const push = s.runner.vy;
  assert.equal(s.runner.takeoff, MOVE.SWING_LAUNCH);
  s.restore(saved);
  run(s, 59, { ...forward, grip: 1 });
  s.tick({ jump: 1 });
  assert.ok(Math.abs(push - s.runner.vy) > 1.3);
});

test('ladder climbing and jump away from pipe use traversal controls', async () => {
  const s = await lab([{ x: 0, y: 6, z: -0.6, d: 0.1, h: 6, kind: KIND.LADDER }]);
  run(s, 120, { ...forward, grip: 1 });
  assert.equal(s.runner.mode, STATE.CLIMB);
  assert.ok(s.runner.y > 3);
  s.tick({ forward: -1, z: 1, jump: 1 });
  assert.ok(s.runner.vz > 4 && s.runner.vy > 6);
});

test('platform carry, belt velocity, slope adhesion and oriented walls', async () => {
  for (const motion of [MOTION.X, MOTION.LIFT, MOTION.BELT]) {
    const s = await lab([{ ...floor, w: 3, d: 4, amp: 1.25, motion, period: 2 }]);
    run(s, 59, {});
    const r = s.runner,
      b = s.bodies[0];
    if (motion === MOTION.X) close(r.x, b.x, 0.05);
    if (motion === MOTION.LIFT) close(r.y, b.y, 0.05);
    if (motion === MOTION.BELT) close(r.z, -0.625, 0.02);
  }
  const s = await lab([
    { ...floor, slope_z: -0.25 },
    { x: 0, y: 6, z: -6, w: 15, h: 7, d: 0.06, yaw: 0.3 },
  ]);
  run(s, 100, sprint);
  close(s.runner.y, -s.runner.z * 0.25, 0.05);
  assert.ok(s.runner.z > -6.3);
});

test('physics is independent of render rate, replay is bit-stable', async () => {
  const outcomes = [];
  for (const fps of [24, 30, 59, 60, 90, 120, 144]) {
    const s = await lab([floor, { x: 0, y: 1, z: -7, w: 4, h: 1, d: 0.75 }]);
    const clock = new PhysicsClock();
    let tick = 0;
    for (let j = 0; j < fps * 4; j++)
      clock.advance(1 / fps, () => {
        s.tick({
          ...sprint,
          held: +(tick > 150 && tick < 210),
          jump: +(tick === 150),
          trick: +(tick === 175),
        });
        tick++;
      });
    assert.equal(tick, 480);
    outcomes.push(s.snapshot());
  }
  for (const result of outcomes) assert.deepEqual(result, outcomes[0]);
});

test('Signal Yard can be cleared with continuous inputs from the starting roof', async () => {
  const { yardLine } = await import('../game/movement/yard-line.ts');
  const s = await lab();
  s.yard();
  s.spawn({ x: 0, y: 0, z: 0 });
  s.tick({});
  const driver = yardLine(s);
  const events = new Set<number>();
  const decks = new Set<number>();
  for (let tick = 0; tick < 3000; tick++) {
    const input = driver();
    if (!input) break;
    const r = s.tick(input);
    events.add(r.event);
    if (r.ground) decks.add(r.ground);
  }
  for (const b of s.bodies.filter(b => b.tag > 0)) assert.ok(decks.has(b.id), 'missed landing ' + b.tag);
  for (const m of [
    MOVE.SPEED_VAULT,
    MOVE.FAST_MANTLE,
    MOVE.BAR_SWING,
    MOVE.SWING_LAUNCH,
    MOVE.LADDER,
    MOVE.BALANCE,
  ])
    assert.ok(events.has(m));
  assert.equal(s.byId.get(s.runner.ground)?.kind, KIND.GOAL);
  assert.equal(s.runner.falls, 0);
});

test('training forecast uses production physics and cannot consume live state', async () => {
  const s = await lab([floor, { x: 14, y: 1, z: 3, w: 2, d: 1, motion: MOTION.X, amp: 3 }]);
  run(s, 38, forward);
  const before = s.snapshot();
  const line = s.predict();
  assert.deepEqual(s.snapshot(), before);
  assert.ok(line.length > 24 && line.at(-1) === 1);
  s.tick({ ...forward, jump: 1, held: 1 });
  while (!s.runner.ground) s.tick({ ...forward, held: 1 });
  close(s.runner.z, line.at(-2)!);
});
