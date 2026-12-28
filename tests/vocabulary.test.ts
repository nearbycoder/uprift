import assert from 'node:assert/strict';
import test from 'node:test';
import { lab, floor, forward, sprint, eventName } from './harness.ts';
import { KIND, STATE, MOVE, type Controls } from '../engine/abi.ts';
import type { Obstacle } from '../engine/runtime.ts';

test('every parkour action can be triggered under the shipped physics', async t => {
  const s = await lab();
  const seen = new Set<number>();
  const aim = { ...forward, grip: 1 },
    side = { side: 1, x: 1 },
    leap = { jump: 1, held: 1 };
  const reset = (bodies: Obstacle[] = [floor], height = 0) => {
    s.replace(bodies);
    s.spawn({ x: 0, y: height, z: 0 });
    if (height === 0) s.tick({});
  };
  const input = (keys: Partial<Controls>, count = 1) => {
    for (let j = 0; j < count; j++) {
      const serial = s.runner.serial;
      const r = s.tick(keys);
      if (serial !== r.serial) seen.add(r.event);
      if (r.action) seen.add(r.action);
      assert.ok(Number.isFinite(r.x + r.y + r.z + r.speed + r.vy));
    }
  };
  const expect = (action: number) => {
    assert.ok(
      seen.has(action),
      'could not trigger ' + eventName(action) + ' / got ' + eventName(s.runner.event),
    );
  };
  input({ ...forward, walk: 1 }, 60);
  input(forward, 60);
  input(sprint, 60);
  input({ z: 1, forward: -1 });
  input(side, 60);
  input({ duck: 1 }, 60);
  for (const id of [MOVE.WALK, MOVE.JOG, MOVE.SPRINT, MOVE.PIVOT, MOVE.SIDESTEP, MOVE.CROUCH]) expect(id);
  for (const extra of [{}, { trick: 1 }, side, { ...side, trick: 1 }]) {
    reset();
    input(sprint, 54);
    input({ ...extra, duck: 1, press: 1 });
    input({ duck: 1 }, 34);
    input({ ...leap, ...forward });
  }
  for (const id of [MOVE.SLIDE, MOVE.POWER_SLIDE, MOVE.ROLL, MOVE.SHOULDER_ROLL, MOVE.SLIDE_JUMP]) expect(id);
  for (const keys of [{}, forward, sprint, side, aim, { ...sprint, dive: 1 }, { ...forward, walk: 1 }]) {
    reset();
    input({ ...keys, dive: 0 }, 68);
    input({ ...keys, ...leap });
    input({ ...sprint, held: 1 }, 103);
    input({ ...sprint, ...leap });
  }
  for (const id of [
    MOVE.VERTICAL_JUMP,
    MOVE.RUNNING_JUMP,
    MOVE.JUMP,
    MOVE.LONG_JUMP,
    MOVE.CAT_LEAP,
    MOVE.SIDE_LEAP,
    MOVE.STRIDE_JUMP,
    MOVE.PRECISION_JUMP,
  ])
    expect(id);
  for (const keys of [
    {},
    { duck: 1 },
    { forward: -1 },
    { grip: 1 },
    side,
    { dive: 1 },
    { grip: 1, trick: 0 },
  ]) {
    reset();
    input(forward, 64);
    input({ ...leap, ...forward });
    input({ held: 1 }, 23);
    input({ trick: 1, ...keys });
    input({}, 81);
  }
  for (const id of [
    MOVE.FRONT_FLIP,
    MOVE.TWIST,
    MOVE.BACKFLIP,
    MOVE.SIDE_FLIP,
    MOVE.TUCK,
    MOVE.DIVE,
    MOVE.REACH,
  ])
    expect(id);
  const vault = (run: Partial<Controls>, key: Partial<Controls>, d = 0.78, kind: number = KIND.BLOCK) => {
    reset([floor, { x: 0, z: -5.33 - d / 2, w: 5, h: 1, d, y: 1, kind }]);
    input(run, run.sprint ? 78 : run.z === -0.86 ? 121 : 108);
    input({ ...aim, ...key }, 6);
  };
  for (const key of [{ walk: 1 }, { dive: 1 }, { trick: 1 }, { duck: 1 }, {}, { side: 1 }])
    vault(forward, key);
  vault({ z: -0.86, forward: 0.86 }, { side: 1 });
  vault(sprint, {});
  vault(sprint, {}, 1.68);
  vault(forward, {}, 0.15, KIND.RAIL);
  // Approach at sprint speed with manual selection, avoiding the assisted vault.
  vault({ ...sprint, assist: 0 }, { side: 1 });
  reset([floor, { x: 0, y: 2.2, z: -5, w: 5, d: 1, h: 1 }]);
  input(aim, 120);
  for (const id of [
    MOVE.UNDERBAR,
    MOVE.KONG,
    MOVE.DOUBLE_KONG,
    MOVE.SAFETY_VAULT,
    MOVE.SPEED_VAULT,
    MOVE.RAIL_VAULT,
    MOVE.DASH_VAULT,
    MOVE.REVERSE_VAULT,
    MOVE.LAZY_VAULT,
    MOVE.SIDE_VAULT,
    MOVE.DIVE_VAULT,
  ])
    expect(id);
  const wall = { x: 1.49, y: 6, z: -8, w: 2, d: 24, h: 7, kind: KIND.WALL };
  for (const duration of [15, 48, 152]) {
    reset([floor, wall]);
    input(sprint, 60);
    input({ ...leap, ...sprint });
    input({ ...sprint, held: 1 }, duration);
    input(leap);
  }
  reset([floor, { ...wall, x: 0, z: -5, w: 4, d: 1 }]);
  input(sprint, 53);
  input({ ...leap, ...sprint });
  input(aim, 55);
  reset([wall], 3);
  input({}, 35);
  input({ grip: 1 });
  for (const id of [
    MOVE.WALL_RUN,
    MOVE.WALL_CLIMB,
    MOVE.TIC_TAC,
    MOVE.WALL_JUMP,
    MOVE.WALL_SLIDE,
    MOVE.WALL_CATCH,
  ])
    expect(id);
  const lip = { x: 0, y: 3, z: -1.7, w: 2, h: 7, d: 2.4 };
  for (const keys of [leap, { ...leap, ...side }, { ...leap, z: 1, forward: -1 }, { press: 1 }]) {
    reset([lip], 3.16);
    input({}, 34);
    input({ grip: 1 });
    assert.equal(s.runner.mode, STATE.HANG);
    if ('jump' in keys && keys.jump === 1 && !('x' in keys || 'z' in keys)) {
      input(side, 58);
      input({}, 12);
    }
    input(keys);
  }
  reset([lip], 14);
  input({}, 130);
  input(aim, 17);
  reset([floor, { ...lip, y: 1.63 }]);
  input(aim);
  reset([floor, { ...lip, y: 1.75 }]);
  input({ ...aim, sprint: 1 });
  for (const id of [
    MOVE.LEDGE_GRAB,
    MOVE.SHIMMY,
    MOVE.PULL_UP,
    MOVE.HANG_JUMP,
    MOVE.BACK_LAUNCH,
    MOVE.DROP,
    MOVE.FAST_MANTLE,
    MOVE.MANTLE,
    MOVE.RECOVERY,
  ])
    expect(id);
  for (const kind of [KIND.ROPE, KIND.LADDER, KIND.PIPE, KIND.BAR]) {
    for (const sprint of [1, 0]) {
      const bar = kind === KIND.BAR;
      reset([{ x: 0, y: bar ? 2.9 : 6, z: -0.59, w: bar ? 3 : 0.21, d: 0.12, h: bar ? 0.12 : 6, kind }], 1.2);
      input({ ...aim, sprint }, 23);
      input(leap);
    }
  }
  for (const id of [
    MOVE.ROPE_SWING,
    MOVE.BAR_SWING,
    MOVE.PIPE_CLIMB,
    MOVE.ROPE_CLIMB,
    MOVE.LADDER,
    MOVE.POLE_JUMP,
    MOVE.SWING_LAUNCH,
  ])
    expect(id);
  reset([{ ...floor, kind: KIND.BEAM, w: 0.42 }]);
  input(forward, 61);
  input({ ...leap, ...forward });
  input({ walk: 1 }, 115);
  for (const key of [{}, { duck: 1 }, { press: 1, duck: 1 }]) {
    for (const height of [3.41, 14.2]) {
      reset([floor], height);
      input(forward, Math.floor(120 * Math.sqrt((2 * height) / 22)) - 6);
      input({ ...forward, ...key });
      input({ ...forward, duck: key.duck ?? 0 }, 12);
    }
  }
  for (const id of [
    MOVE.PRECISION_LAND,
    MOVE.RUNNING_LAND,
    MOVE.LANDING_ROLL,
    MOVE.SLIDE_LAND,
    MOVE.RECOVERY_ROLL,
    MOVE.BALANCE,
    MOVE.STUMBLE,
  ])
    expect(id);
  // These combinations use real approaches, timing and input. They never
  // assign a player state or inject a movement event to force a pass.
  const back = { z: 1, forward: -1 },
    push = { ...forward, held: 1 };
  const front = { x: 0, z: -0.9, y: 10, d: 1, w: 7, h: 17, kind: KIND.WALL };
  reset([front, { ...front, z: 1.9 }], 1);
  input(push, 12);
  input(leap);
  for (let j = 0; j < 110 && s.runner.action !== MOVE.SCRAMBLE; j++) input({ ...back, held: 1 });
  input(leap);
  expect(MOVE.SCRAMBLE);
  expect(MOVE.REBOUND);

  reset([floor, { ...front, z: -4, y: 3.35 }]);
  input(sprint, 43);
  input({ ...leap, ...sprint });
  input(push, 85);
  expect(MOVE.WALL_TRANSFER);
  reset([{ ...floor, kind: KIND.BEAM, w: 1.5 }, front], 1.3);
  input(push, 9);
  input(leap);
  input(back, 120);
  expect(MOVE.WALL_TO_RAIL);

  reset([floor, { ...front, z: -9, y: 3 }]);
  input(sprint, 60);
  input({ ...leap, ...sprint });
  input({ ...sprint, held: 1 }, 32);
  input({ ...aim, sprint: 1 }, 54);
  expect(MOVE.CAT_HANG);
  const bar = { x: 0, y: 2.9, z: -0.59, w: 3, h: 0.12, d: 0.12, kind: KIND.BAR };
  for (const target of [{ ...bar, y: 4.2 }, front]) {
    reset([bar, { ...target, z: -2.9 }], 1.2);
    input(aim, 23);
    input({ ...forward, ...leap });
    input(aim, 97);
  }
  expect(MOVE.TRANSFER);
  expect(MOVE.SWING_TO_WALL);
  reset(
    [
      { ...bar, kind: KIND.PIPE, h: 6, y: 6, w: 0.21 },
      { ...front, y: 3.15, z: -2.96 },
    ],
    1.2,
  );
  input(aim, 23);
  input({ ...forward, ...leap });
  input(sprint, 43);
  input({ ...aim, walk: 1 }, 45);
  expect(MOVE.CLIMB_TRANSFER);
  reset([lip, { x: 0, y: 3, w: 3, z: -0.91, d: 0.2, h: 0.16 }], 3.16);
  input({}, 34);
  input({ grip: 1 });
  input({ press: 1 });
  input({ grip: 1 }, 81);
  expect(MOVE.REGRAB);
  reset([{ ...floor, kind: KIND.BEAM, w: 0.1 }]);
  input(side, 13);
  input({ x: -1, side: -1 }, 40);
  expect(MOVE.BALANCE_SAVE);
  vault(forward, {});
  input({ ...forward, walk: 1 }, 120);
  expect(MOVE.VAULT_TO_PRECISION);
  reset([floor], 1.2);
  input({}, 60);
  expect(MOVE.SOFT_LAND);
  seen.delete(MOVE.IDLE);
  t.diagnostic(
    seen.size +
      ' observed events. ' +
      [...seen]
        .sort((a, b) => a - b)
        .map(eventName)
        .join(', '),
  );
  assert.equal(seen.size, Object.keys(MOVE).length - 1);
});
